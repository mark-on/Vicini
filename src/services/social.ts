import { randomUUID } from "node:crypto";
import { and, eq, inArray, ne, or } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import type { ConnectionsListResponse, EventInvitationDTO, InvitationDirection, RequestConnectionResponse, RespondConnectionResponse, RespondInvitationResponse } from "../contracts/social";
import { getDb, type Db } from "../db/client";
import { events, interests, invitations, profiles, relationships, users, venues } from "../db/schema";
import { changeParticipation, hasActiveInvitationContact, pairKey } from "./events";
import { ApiError } from "./http";

const inviter = alias(users, "inviter");
const invitee = alias(users, "invitee");

export function invitationsFor(db: Db, actor: string, direction: InvitationDirection, eventId?: string): EventInvitationDTO[] {
  return db.select({
    id: invitations.id, eventId: events.id, eventTitle: events.title, eventCategoryTag: events.categoryTag,
    eventNeighborhood: venues.neighborhood, eventLocationLabel: venues.locationLabel,
    eventStartsAt: events.startsAt, eventEndsAt: events.endsAt,
    inviterId: inviter.id, inviterDisplayName: inviter.displayName, inviteeId: invitee.id,
    inviteeDisplayName: invitee.displayName, status: invitations.status, createdAt: invitations.createdAt,
    respondedAt: invitations.respondedAt,
  }).from(invitations).innerJoin(events, eq(events.id, invitations.eventId)).innerJoin(venues, eq(venues.id, events.venueId))
    .innerJoin(inviter, eq(inviter.id, invitations.inviterId)).innerJoin(invitee, eq(invitee.id, invitations.inviteeId))
    .where(and(
      eq(direction === "sent" ? invitations.inviterId : invitations.inviteeId, actor),
      eventId ? eq(events.id, eventId) : undefined,
      or(ne(invitations.status, "pending"), hasActiveInvitationContact(db)),
    ))
    .orderBy(invitations.createdAt, invitations.id).all();
}

export function respondInvitation(actor: string, id: string, action: "accept" | "decline"): RespondInvitationResponse {
  return getDb().transaction((tx) => {
    const invitation = tx.select().from(invitations).where(eq(invitations.id, id)).get();
    if (!invitation) throw new ApiError("RESOURCE_NOT_FOUND", "Invito non trovato.");
    if (invitation.inviteeId !== actor) throw new ApiError("FORBIDDEN_OWNERSHIP", "L'invito è destinato a un'altra persona.");
    const status = action === "accept" ? "accepted" : "declined";
    if (invitation.status === status) return { invitationId: id, eventId: invitation.eventId, status };
    if (invitation.status !== "pending") throw new ApiError("VALIDATION_ERROR", "Hai già risposto a questo invito.");
    const now = new Date().toISOString();
    if (action === "accept") {
      const match = tx.select().from(relationships).where(and(eq(relationships.pairKey, pairKey(actor, invitation.inviterId)), eq(relationships.status, "accepted"))).get();
      if (!match) throw new ApiError("NOT_CONNECTED", "Il contatto non è più attivo.");
      const { participantCount, spotsRemaining } = changeParticipation(tx, actor, invitation.eventId, "joined", now);
      return { invitationId: id, eventId: invitation.eventId, status, participantCount, spotsRemaining };
    }
    tx.update(invitations).set({ status, respondedAt: now }).where(eq(invitations.id, id)).run();
    return { invitationId: id, eventId: invitation.eventId, status };
  }, { behavior: "immediate" });
}

export function listConnections(actor: string): ConnectionsListResponse {
  const db = getDb();
  const result: ConnectionsListResponse = { accepted: [], pendingSent: [], pendingReceived: [] };
  const rows = db.select().from(relationships)
    .where(and(or(eq(relationships.requesterId, actor), eq(relationships.addresseeId, actor)),
      inArray(relationships.status, ["accepted", "pending"]))).orderBy(relationships.id).all();
  const ownTags = new Set(db.select({ tag: interests.tag }).from(interests).where(eq(interests.userId, actor)).all().map(({ tag }) => tag));
  for (const row of rows) {
    if (row.status !== "accepted" && row.status !== "pending") continue;
    const sent = row.requesterId === actor;
    const otherUserId = sent ? row.addresseeId : row.requesterId;
    const person = db.select({ ageRange: profiles.ageRange, neighborhood: profiles.neighborhood,
      displayName: users.displayName, share: profiles.allowGroupPlanningInterests,
    }).from(profiles).innerJoin(users, eq(users.id, profiles.userId)).where(eq(profiles.userId, otherUserId)).get();
    if (!person) continue;
    const sharedInterests = row.status === "accepted" && person.share
      ? db.select({ tag: interests.tag }).from(interests).where(eq(interests.userId, otherUserId)).all().map(({ tag }) => tag).filter((tag) => ownTags.has(tag)) : [];
    const key = row.status === "accepted" ? "accepted" : sent ? "pendingSent" : "pendingReceived";
    result[key].push({ relationshipId: row.id, otherUserId, displayName: person.displayName, ageRange: person.ageRange,
      neighborhood: person.neighborhood, sharedInterests, status: row.status, createdAt: row.createdAt });
  }
  return result;
}

export function insertConnection(db: Db, actor: string, targetUserId: string, now: string): RequestConnectionResponse {
  if (actor === targetUserId) throw new ApiError("VALIDATION_ERROR", "Scegli un'altra persona.");
  const target = db.select().from(profiles).innerJoin(users, eq(users.id, profiles.userId))
    .where(and(eq(users.id, targetUserId), eq(users.role, "senior"))).get();
  if (!target) throw new ApiError("RESOURCE_NOT_FOUND", "Persona non trovata.");
  if (!target.user_profiles.discoverable) throw new ApiError("TARGET_NOT_DISCOVERABLE", "Questa persona non è disponibile alla scoperta.");
  const key = pairKey(actor, targetUserId);
  if (db.select().from(relationships).where(eq(relationships.pairKey, key)).get()) throw new ApiError("RELATIONSHIP_EXISTS", "Esiste già una richiesta o un contatto.");
  const relationshipId = "rel_" + randomUUID();
  db.insert(relationships).values({ id: relationshipId, pairKey: key, requesterId: actor, addresseeId: targetUserId,
    status: "pending", createdAt: now, updatedAt: now }).run();
  return { relationshipId, targetUserId, status: "pending" };
}

export function requestConnection(actor: string, target: string) {
  return getDb().transaction((tx) => insertConnection(tx, actor, target, new Date().toISOString()), { behavior: "immediate" });
}

export function respondConnection(actor: string, id: string, action: "accept" | "decline"): RespondConnectionResponse {
  return getDb().transaction((tx) => {
    const row = tx.select().from(relationships).where(eq(relationships.id, id)).get();
    if (!row) throw new ApiError("RESOURCE_NOT_FOUND", "Richiesta non trovata.");
    if (row.addresseeId !== actor) throw new ApiError("FORBIDDEN_OWNERSHIP", "La richiesta è destinata a un'altra persona.");
    const status = action === "accept" ? "accepted" : "declined";
    if (row.status !== status) {
      if (row.status !== "pending") throw new ApiError("RELATIONSHIP_EXISTS", "Hai già risposto.");
      tx.update(relationships).set({ status, updatedAt: new Date().toISOString() }).where(eq(relationships.id, id)).run();
    }
    return { relationshipId: id, status };
  }, { behavior: "immediate" });
}
