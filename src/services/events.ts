import { randomUUID } from "node:crypto";
import { and, asc, eq, exists, inArray, sql } from "drizzle-orm";
import type { CreateEventRequest, CreateEventResponse, EventDetailDTO, EventListQuery, EventListResponse, EventParticipationResponse, EventSummaryDTO } from "../contracts/events";
import { DEFAULT_CITY_MAP_CENTER, PUBLIC_NEIGHBORHOOD_MAP_CENTERS } from "../contracts/taxonomy";
import type { SessionUserDTO } from "../contracts/session";
import { getDb, type Db } from "../db/client";
import { events, invitations, participations, profiles, relationships, users, venues } from "../db/schema";
import { EVENT_CREATION_DATE_MESSAGE, isEventCreationDateAllowed } from "../lib/event-date";
import { ApiError } from "./http";

function eventRows(db: Db) {
  return db.select().from(events).innerJoin(venues, eq(venues.id, events.venueId))
    .innerJoin(users, eq(users.id, events.organizerId));
}
type EventRow = ReturnType<ReturnType<typeof eventRows>["all"]>[number];

function summary(row: EventRow, actor: string, roster: { userId: string }[], invited: boolean): EventSummaryDTO {
  const { events: event, public_venues: venue } = row;
  return {
    id: event.id, title: event.title, categoryTag: event.categoryTag, secondaryTags: event.secondaryTags,
    venueId: venue.id, neighborhood: venue.neighborhood, venueName: venue.venueName,
    locationLabel: venue.locationLabel, publicLatitude: venue.publicLatitude, publicLongitude: venue.publicLongitude,
    startsAt: event.startsAt, endsAt: event.endsAt, maxParticipants: event.maxParticipants,
    participantCount: roster.length, spotsRemaining: Math.max(0, event.maxParticipants - roster.length),
    viewerStatus: event.organizerId === actor ? "organizer" : roster.some((p) => p.userId === actor) ? "joined" : invited ? "invited" : "none",
    accessibilityTags: event.accessibilityTags,
  };
}

export function hasActiveInvitationContact(db: Db) {
  const key = sql<string>`min(${invitations.inviterId}, ${invitations.inviteeId}) || ':' || max(${invitations.inviterId}, ${invitations.inviteeId})`;
  return exists(db.select({ id: relationships.id }).from(relationships)
    .where(and(eq(relationships.pairKey, key), eq(relationships.status, "accepted"))));
}

export function listEvents(actor: SessionUserDTO, query: EventListQuery): EventListResponse {
  const db = getDb();
  const now = new Date().toISOString();
  const participants = db.select({ eventId: participations.eventId, userId: participations.userId })
    .from(participations).where(inArray(participations.status, ["joined", "attended"])).all();
  const pending = new Set(db.select({ eventId: invitations.eventId }).from(invitations)
    .where(and(eq(invitations.inviteeId, actor.userId), eq(invitations.status, "pending"), hasActiveInvitationContact(db))).all().map((row) => row.eventId));
  const rosters = new Map<string, { userId: string }[]>();
  for (const participant of participants) {
    const roster = rosters.get(participant.eventId) ?? [];
    roster.push(participant);
    rosters.set(participant.eventId, roster);
  }
  const from = query.dateFrom && new Date(query.dateFrom).toISOString();
  const to = query.dateTo && new Date(query.dateTo).toISOString();
  if (from && to && from > to) throw new ApiError("VALIDATION_ERROR", "Intervallo di date non valido.");
  const search = query.q?.toLocaleLowerCase("it");
  const box = query.bbox;
  const matches = eventRows(db).where(eq(events.status, "published")).orderBy(asc(events.startsAt), asc(events.id)).all()
    .map((row) => summary(row, actor.userId, rosters.get(row.events.id) ?? [], pending.has(row.events.id)))
    .filter((event) =>
      (query.scope === "mine" ? ["joined", "organizer"].includes(event.viewerStatus)
        : query.scope === "past" ? event.startsAt <= now : event.startsAt > now) &&
      (!search || [event.title, event.venueName, event.locationLabel].some((value) => value.toLocaleLowerCase("it").includes(search))) &&
      (!query.category || event.categoryTag === query.category) &&
      (!query.neighborhood || event.neighborhood === query.neighborhood) &&
      (!from || event.startsAt >= from) && (!to || event.startsAt <= to) &&
      (!box || (event.publicLatitude >= box.minLat && event.publicLatitude <= box.maxLat &&
        event.publicLongitude >= box.minLng && event.publicLongitude <= box.maxLng)) &&
      (!query.hasSpotsOnly || event.spotsRemaining > 0) &&
      (!query.accessibility || event.accessibilityTags.includes(query.accessibility)));
  const neighborhood = query.neighborhood ?? actor.neighborhood;
  return { events: matches.slice(query.offset, query.offset + query.limit), total: matches.length,
    mapDefaults: neighborhood ? PUBLIC_NEIGHBORHOOD_MAP_CENTERS[neighborhood] : DEFAULT_CITY_MAP_CENTER };
}

function publicEvent(db: Db, id: string) {
  const row = eventRows(db).where(and(eq(events.id, id), eq(events.status, "published"))).get();
  if (!row) throw new ApiError("RESOURCE_NOT_FOUND", "Evento non trovato.");
  return row;
}

export function eventDetail(actor: string, id: string, db: Db = getDb()): EventDetailDTO {
  const row = publicEvent(db, id);
  const roster = db.select({ userId: users.id, displayName: users.displayName, visible: profiles.showInEventLists })
    .from(participations).innerJoin(users, eq(users.id, participations.userId))
    .leftJoin(profiles, eq(profiles.userId, users.id))
    .where(and(eq(participations.eventId, id), inArray(participations.status, ["joined", "attended"])))
    .orderBy(asc(users.id)).all();
  const invited = db.select({ id: invitations.id }).from(invitations)
    .where(and(eq(invitations.eventId, id), eq(invitations.inviteeId, actor), eq(invitations.status, "pending"), hasActiveInvitationContact(db))).get();
  return { ...summary(row, actor, roster, !!invited), description: row.events.description,
    organizerDisplayName: row.users.displayName,
    visibleParticipants: roster.filter((p) => p.visible).map(({ userId, displayName }) => ({ userId, displayName })) };
}

export function pairKey(a: string, b: string) {
  return [a, b].sort().join(":");
}

export function insertEvent(db: Db, actor: string, request: CreateEventRequest, now: string): CreateEventResponse {
  const venue = db.select().from(venues).where(eq(venues.id, request.venueId)).get();
  if (!venue) throw new ApiError("INVALID_VENUE", "Scegli una sede pubblica disponibile.");
  const startsAt = new Date(request.startsAt).toISOString();
  const endsAt = new Date(request.endsAt).toISOString();
  if (!isEventCreationDateAllowed(new Date(startsAt), new Date(now))) {
    throw new ApiError("EVENT_ALREADY_STARTED", EVENT_CREATION_DATE_MESSAGE);
  }
  const invitees = [...new Set(request.inviteConnectionIds ?? [])];
  if (invitees.length + 1 > request.maxParticipants) throw new ApiError("VALIDATION_ERROR", "Aumenta i posti o riduci gli invitati.");
  for (const inviteeId of invitees) {
    const accepted = db.select({ id: relationships.id }).from(relationships)
      .where(and(eq(relationships.pairKey, pairKey(actor, inviteeId)), eq(relationships.status, "accepted"))).get();
    if (!accepted) throw new ApiError("NOT_CONNECTED", "Puoi invitare solo i tuoi contatti.");
  }
  const id = "evt_" + randomUUID();
  const { title, description, categoryTag, secondaryTags, accessibilityTags, maxParticipants, venueId } = request;
  db.insert(events).values({ id, organizerId: actor, title, description, categoryTag, secondaryTags,
    accessibilityTags, maxParticipants, venueId, startsAt, endsAt, createdAt: now }).run();
  db.insert(participations).values({ eventId: id, userId: actor, status: "joined", joinedAt: now, updatedAt: now }).run();
  for (const inviteeId of invitees) {
    db.insert(invitations).values({ id: "inv_" + randomUUID(), eventId: id, inviterId: actor, inviteeId, createdAt: now }).run();
  }
  return { event: eventDetail(actor, id, db), invitationsCreated: invitees.length };
}

export function createEvent(actor: string, request: CreateEventRequest) {
  return getDb().transaction((tx) => insertEvent(tx, actor, request, new Date().toISOString()), { behavior: "immediate" });
}

export function changeParticipation(db: Db, actor: string, id: string, status: "joined" | "left", now: string): EventParticipationResponse {
  const { events: event } = publicEvent(db, id);
  if (event.startsAt <= now) throw new ApiError("EVENT_ALREADY_STARTED", "L'evento è già iniziato.");
  const member = and(eq(participations.eventId, id), eq(participations.userId, actor));
  const current = db.select().from(participations).where(member).get();
  const count = db.select({ total: sql<number>`count(*)` }).from(participations)
    .where(and(eq(participations.eventId, id), eq(participations.status, "joined"))).get()?.total ?? 0;
  if (status === "joined") {
    if (current?.status === "joined") throw new ApiError("ALREADY_JOINED", "Sei già iscritto a questo evento.");
    if (count >= event.maxParticipants) throw new ApiError("EVENT_FULL", "I posti sono esauriti.");
    db.insert(participations).values({ eventId: id, userId: actor, status, joinedAt: now, updatedAt: now })
      .onConflictDoUpdate({ target: [participations.eventId, participations.userId], set: { status, joinedAt: now, updatedAt: now } }).run();
    db.update(invitations).set({ status: "accepted", respondedAt: now }).where(and(
      eq(invitations.eventId, id), eq(invitations.inviteeId, actor), eq(invitations.status, "pending"))).run();
  } else {
    if (event.organizerId === actor) throw new ApiError("ORGANIZER_CANNOT_LEAVE", "L'organizzatore non può lasciare l'evento.");
    if (current?.status !== "joined") throw new ApiError("NOT_PARTICIPATING", "Non risulti iscritto.");
    db.update(participations).set({ status, updatedAt: now }).where(member).run();
  }
  const participantCount = count + (status === "joined" ? 1 : -1);
  return { eventId: id, status, participantCount, spotsRemaining: event.maxParticipants - participantCount };
}

export function updateParticipation(actor: string, id: string, status: "joined" | "left") {
  return getDb().transaction((tx) => changeParticipation(tx, actor, id, status, new Date().toISOString()), { behavior: "immediate" });
}
