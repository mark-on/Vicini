import { and, eq, inArray } from "drizzle-orm";
import {
  ConfirmProposalResponseSchema, PersistableProposalRecordSchema,
  type ConfirmProposalResponse, type PersistableProposalTarget, type PlannerProposalService,
} from "../contracts/planner";
import { getDb, type Db } from "../db/client";
import { availabilities, profiles, proposals, users, venues } from "../db/schema";
import { overlapsEnrollment, timeWindow } from "../engine/availability";
import { declaredSlot } from "../engine/constraints";
import { changeParticipation, eventDetail, insertEvent } from "./events";
import { EVENT_CREATION_DATE_MESSAGE, isEventCreationDateAllowed } from "../lib/event-date";
import { ApiError } from "./http";
import { invitationsFor } from "./social";

function stale(): never {
  throw new ApiError("PROPOSAL_STALE", "La proposta è cambiata. Chiedine una aggiornata.");
}

function isRetiredPersonProposal(snapshot: unknown) {
  if (!snapshot || typeof snapshot !== "object") return false;
  const record = snapshot as { proposalType?: unknown; authoritativeTarget?: { action?: unknown } };
  return record.proposalType === "discoverable_person" || record.authoritativeTarget?.action === "request_connection";
}

function revalidateGroup(db: Db, actor: string, target: Extract<PersistableProposalTarget, { action: "create_and_invite_event" }>, now: string) {
  const startsAt = new Date(target.startsAt).toISOString();
  const endsAt = new Date(target.endsAt).toISOString();
  if (!isEventCreationDateAllowed(new Date(startsAt), new Date(now))) {
    throw new ApiError("EVENT_ALREADY_STARTED", EVENT_CREATION_DATE_MESSAGE);
  }
  if (endsAt <= startsAt || Date.parse(endsAt) - Date.parse(startsAt) > 43200000) stale();
  const invitees = target.participantSnapshots.map((person) => person.userId);
  if (new Set(invitees).size !== invitees.length || invitees.includes(actor) || target.maxParticipants < invitees.length + 1) stale();
  const venue = db.select().from(venues).where(eq(venues.id, target.venueId)).get();
  if (!venue) throw new ApiError("INVALID_VENUE", "La sede pubblica non è disponibile.");
  const invitedProfiles = db.select().from(profiles).innerJoin(users, eq(users.id, profiles.userId))
    .where(and(inArray(profiles.userId, [actor, ...invitees]), eq(users.role, "senior"))).all();
  if (invitedProfiles.length !== invitees.length + 1) stale();
  const organizer = invitedProfiles.find((p) => p.users.id === actor);
  if (!organizer || timeWindow(new Date(startsAt), organizer.users.timezone) !== target.timeWindowCode) stale();
  if (invitedProfiles.some((p) => p.user_profiles.requiresStepFreeAccess) &&
      (!venue.accessibilityTags.includes("senza_barriere") || !target.accessibilityTags.includes("senza_barriere"))) stale();
  if (overlapsEnrollment(db, actor, startsAt, endsAt)) stale();
  for (const snapshot of target.participantSnapshots) {
    const row = invitedProfiles.find((p) => p.users.id === snapshot.userId)?.user_profiles;
    if (!row || (snapshot.reliedOnInterestConsent && !row.allowGroupPlanningInterests)) stale();
    if (snapshot.reliedOnAvailabilityConsent || snapshot.expectedAvailabilityStatus === "compatible") {
      if (!row.allowGroupPlanningAvailability || overlapsEnrollment(db, snapshot.userId, startsAt, endsAt)) stale();
      const slots = db.select().from(availabilities).where(eq(availabilities.userId, snapshot.userId)).all();
      if (!declaredSlot(target.timeWindowCode, slots)) stale();
    }
  }
  return { startsAt, endsAt, invitees };
}

export const plannerProposalService: PlannerProposalService = {
  savePendingProposals(records) {
    if (!records.length) return;
    const valid = records.map((record) => PersistableProposalRecordSchema.parse(record));
    getDb().transaction((tx) => {
      for (const snapshot of valid) {
        const existing = tx.select().from(proposals).where(eq(proposals.proposalId, snapshot.proposalId)).get();
        if (existing) {
          if (JSON.stringify(existing.snapshot) !== JSON.stringify(snapshot)) stale();
          continue;
        }
        tx.insert(proposals).values({ proposalId: snapshot.proposalId, ownerUserId: snapshot.ownerUserId,
          snapshot, expiresAt: snapshot.expiresAt }).run();
      }
    }, { behavior: "immediate" });
  },

  confirmProposal(actor, { proposalId, stateFingerprint }) {
    return getDb().transaction((tx) => {
      const row = tx.select().from(proposals).where(eq(proposals.proposalId, proposalId)).get();
      if (!row) throw new ApiError("RESOURCE_NOT_FOUND", "Proposta non trovata.");
      if (row.ownerUserId !== actor) throw new ApiError("FORBIDDEN_OWNERSHIP", "La proposta appartiene a un'altra persona.");
      const person = tx.select().from(users).innerJoin(profiles, eq(profiles.userId, users.id))
        .where(and(eq(users.id, actor), eq(users.role, "senior"))).get();
      if (!person) throw new ApiError("FORBIDDEN_ROLE", "La conferma è riservata ai partecipanti.");
      if (isRetiredPersonProposal(row.snapshot)) {
        throw new ApiError("PROPOSAL_STALE", "Questa proposta di connessione non è più confermabile. Gestisci i contatti dalla sezione Connessioni.");
      }
      if (row.status === "confirmed" && row.result) return { ...row.result, idempotentReplay: true };
      const now = new Date().toISOString();
      if (now >= row.expiresAt) throw new ApiError("PROPOSAL_EXPIRED", "La proposta è scaduta.");
      const snapshot = PersistableProposalRecordSchema.parse(row.snapshot);
      if (stateFingerprint !== undefined && stateFingerprint !== snapshot.stateFingerprint) stale();
      const target = snapshot.authoritativeTarget;
      const base = { proposalId, status: "confirmed" as const, confirmedAt: now, idempotentReplay: false };
      let result: ConfirmProposalResponse;
      switch (target.action) {
        case "join_event": {
          const event = eventDetail(actor, target.eventId, tx);
          if (event.startsAt <= now) throw new ApiError("EVENT_ALREADY_STARTED", "L'evento è già iniziato.");
          if (event.viewerStatus === "organizer" || event.viewerStatus === "joined") throw new ApiError("ALREADY_JOINED", "Sei già iscritto a questo evento.");
          if (person.user_profiles.requiresStepFreeAccess && !event.accessibilityTags.includes("senza_barriere")) stale();
          if (overlapsEnrollment(tx, actor, event.startsAt, event.endsAt)) stale();
          result = { ...base, action: target.action, participation: changeParticipation(tx, actor, target.eventId, "joined", now) };
          break;
        }
        case "create_and_invite_event": {
          const { startsAt, endsAt, invitees } = revalidateGroup(tx, actor, target, now);
          const createdEvent = insertEvent(tx, actor, { venueId: target.venueId, title: target.title, description: target.description,
            categoryTag: target.categoryTag, startsAt, endsAt, maxParticipants: target.maxParticipants, secondaryTags: [],
            accessibilityTags: target.accessibilityTags, inviteConnectionIds: invitees }, now);
          result = { ...base, action: target.action, createdEvent, invitations: invitationsFor(tx, actor, "sent", createdEvent.event.id) };
          break;
        }
      }
      const parsed = ConfirmProposalResponseSchema.parse(result);
      tx.update(proposals).set({ status: "confirmed", confirmedAt: now, result: parsed }).where(eq(proposals.proposalId, proposalId)).run();
      return parsed;
    }, { behavior: "immediate" });
  },
};
