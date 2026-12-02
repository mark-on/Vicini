import { createHash, randomUUID } from "node:crypto";
import { and, eq, gt, or } from "drizzle-orm";
import {
  CAREGIVER_NON_CLINICAL_DISCLAIMER_IT,
  CAREGIVER_PERMISSION_SCOPES,
  CAREGIVER_DEFAULT_GRANTS,
  RECORDED_ACTIVITY_MIN_DISTINCT_DAYS,
  RECORDED_ACTIVITY_TIMEZONE,
  RECORDED_ACTIVITY_WINDOW_DAYS,
  SYNTHETIC_DATA_SOURCES,
  type CaregiverGrantRecordDTO,
  type CaregiverGrantsMap,
  type CaregiverPermissionScope,
  type CaregiverSummaryResponse,
  CaregiverGrantRecordDTOSchema,
  CaregiverSummaryResponseSchema,
  UpdateCaregiverGrantsRequestSchema,
  type UpdateCaregiverGrantsRequest,
} from "../contracts/caregiver";
import type { SessionUserDTO } from "../contracts/session";
import { getDb, type Db } from "../db/client";
import { caregiverRelationships, events, interests, participations, profiles, relationships, users, venues } from "../db/schema";
import { ApiError } from "./http";
import { localDate } from "../domain/profile";

const scopeLabels = {
  senior_summary: "Riepilogo profilo",
  connections_count: "Conoscenze",
  upcoming_activities: "Attività in programma",
  activity_history: "Storico attività",
  interests: "Interessi",
  synthetic_steps: "Passi demo",
  recorded_activity_index: "Attività registrata",
  synthetic_location: "Zona demo",
} satisfies Record<CaregiverPermissionScope, string>;

function grantedScopes(grants: CaregiverGrantsMap): CaregiverPermissionScope[] {
  return CAREGIVER_PERMISSION_SCOPES.filter((scope) => grants[scope]);
}

function grantRecord(db: Db, row: typeof caregiverRelationships.$inferSelect): CaregiverGrantRecordDTO {
  const caregiver = db.select({ displayName: users.displayName }).from(users)
    .where(eq(users.id, row.caregiverUserId)).get();
  if (!caregiver) throw new ApiError("RESOURCE_NOT_FOUND", "Caregiver non trovato.");
  return CaregiverGrantRecordDTOSchema.parse({
    relationshipId: row.id, seniorId: row.seniorUserId, caregiverUserId: row.caregiverUserId,
    caregiverDisplayName: caregiver.displayName, relationshipLabelIt: row.relationshipLabelIt,
    relationshipStatus: row.status, grants: row.grants, grantedScopes: row.status === "active" ? grantedScopes(row.grants) : [],
    updatedAt: row.updatedAt, revokedAt: row.revokedAt,
  });
}

export function listCaregiverGrants(seniorId: string) {
  const db = getDb();
  return { relationships: db.select().from(caregiverRelationships).where(eq(caregiverRelationships.seniorUserId, seniorId))
    .orderBy(caregiverRelationships.caregiverUserId).all().map((row) => grantRecord(db, row)) };
}

export function updateCaregiverGrants(seniorId: string, input: UpdateCaregiverGrantsRequest) {
  const request = UpdateCaregiverGrantsRequestSchema.parse(input);
  const db = getDb();
  return db.transaction((tx) => {
    const senior = tx.select({ role: users.role }).from(users).where(eq(users.id, seniorId)).get();
    if (senior?.role !== "senior") throw new ApiError("FORBIDDEN_ROLE", "Il consenso può essere gestito solo dalla persona interessata.");
    const caregiver = tx.select({ role: users.role }).from(users).where(eq(users.id, request.caregiverUserId)).get();
    if (caregiver?.role !== "caregiver") throw new ApiError("RESOURCE_NOT_FOUND", "Caregiver non trovato.");
    if (seniorId === request.caregiverUserId) throw new ApiError("VALIDATION_ERROR", "Scegli un caregiver diverso da te.");
    const now = new Date().toISOString();
    const status = request.relationshipStatus ?? "active";
    const grants = status === "revoked" ? { ...CAREGIVER_DEFAULT_GRANTS } : request.grants;
    const existing = tx.select().from(caregiverRelationships).where(and(
      eq(caregiverRelationships.seniorUserId, seniorId), eq(caregiverRelationships.caregiverUserId, request.caregiverUserId),
    )).get();
    const row = existing
      ? tx.update(caregiverRelationships).set({ status, grants, updatedAt: now, revokedAt: status === "revoked" ? now : null })
        .where(eq(caregiverRelationships.id, existing.id)).returning().get()
      : tx.insert(caregiverRelationships).values({ id: "cgr_" + randomUUID(), seniorUserId: seniorId,
        caregiverUserId: request.caregiverUserId, relationshipLabelIt: scopeLabels.senior_summary,
        status, grants, updatedAt: now, revokedAt: status === "revoked" ? now : null }).returning().get();
    if (!row) throw new ApiError("INTERNAL_ERROR", "Non è stato possibile aggiornare le autorizzazioni.");
    return grantRecord(tx, row);
  }, { behavior: "immediate" });
}

function shiftDate(date: string, delta: number) {
  const [year = 0, month = 1, day = 1] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + delta)).toISOString().slice(0, 10);
}

function unavailable(reasonIt: string) {
  return { status: "insufficient_data" as const, reasonIt };
}

function protectedSection<T>(allowed: boolean, value: T | undefined, missingReason: string) {
  if (!allowed) return { status: "not_shared" as const, reasonIt: "La persona non ha condiviso questa sezione." };
  return value === undefined ? unavailable(missingReason) : { status: "available" as const, data: value };
}

function syntheticSteps(seniorId: string, date: string, now: Date) {
  const dailySeries = Array.from({ length: 7 }, (_, index) => {
    const day = shiftDate(date, index - 6);
    const digest = createHash("sha256").update(`${seniorId}:${day}:demo-steps`).digest();
    const steps = 2800 + digest.readUInt32BE(0) % 7601;
    return { date: day, steps };
  });
  const todaySteps = dailySeries.at(-1)!.steps;
  const average = Math.round(dailySeries.reduce((sum, item) => sum + item.steps, 0) / dailySeries.length);
  return {
    timezone: RECORDED_ACTIVITY_TIMEZONE,
    referenceDate: date,
    todaySteps,
    trailing7DayAverageSteps: average,
    dailySeries,
    recordedAt: now.toISOString(),
    sourceMeta: {
      isSynthetic: true as const,
      source: SYNTHETIC_DATA_SOURCES[0],
      labelIt: "Dato sintetico per la demo",
      disclaimerIt: "Non proviene da un dispositivo o da una misurazione reale.",
    },
  };
}

function recordedIndex(attendance: { date: string }[], startDate: string, endDate: string, now: Date) {
  const distinctDays = new Set(attendance.map(({ date }) => date));
  if (distinctDays.size < RECORDED_ACTIVITY_MIN_DISTINCT_DAYS) return;
  const count = attendance.length;
  // Non-clinical bands use confirmed event counts in this 28-day window:
  // 3–4 low, 5–8 moderate, and 9+ higher recorded activity.
  const band = count <= 4 ? "low_recorded_activity" as const
    : count <= 8 ? "moderate_recorded_activity" as const : "higher_recorded_activity" as const;
  const labelIt = band === "low_recorded_activity" ? "Attività registrata: fascia contenuta"
    : band === "moderate_recorded_activity" ? "Attività registrata: fascia intermedia"
      : "Attività registrata: fascia più frequente";
  return {
    timezone: RECORDED_ACTIVITY_TIMEZONE,
    windowDays: RECORDED_ACTIVITY_WINDOW_DAYS,
    windowStartDate: startDate,
    windowEndDate: endDate,
    minimumRequiredDays: RECORDED_ACTIVITY_MIN_DISTINCT_DAYS,
    confirmedAttendedEventsCount: count,
    distinctAttendanceDaysCount: distinctDays.size,
    countedParticipationStatus: "attended" as const,
    band,
    labelIt,
    nonClinicalDisclaimerIt: CAREGIVER_NON_CLINICAL_DISCLAIMER_IT,
    computedAt: now.toISOString(),
  };
}

export function caregiverSummary(caregiver: SessionUserDTO, seniorId: string, now = new Date()): CaregiverSummaryResponse {
  const db = getDb();
  const relation = db.select().from(caregiverRelationships).where(and(
    eq(caregiverRelationships.seniorUserId, seniorId), eq(caregiverRelationships.caregiverUserId, caregiver.userId),
    eq(caregiverRelationships.status, "active"),
  )).get();
  if (!relation) throw new ApiError("CAREGIVER_PERMISSION_REVOKED", "La persona non ha concesso accesso al riepilogo caregiver.");
  const account = db.select().from(users).innerJoin(profiles, eq(profiles.userId, users.id))
    .where(and(eq(users.id, seniorId), eq(users.role, "senior"))).get();
  if (!account) throw new ApiError("RESOURCE_NOT_FOUND", "Profilo non trovato.");

  const grants = relation.grants;
  const has = (scope: CaregiverPermissionScope) => relation.status === "active" && grants[scope];
  const date = localDate(RECORDED_ACTIVITY_TIMEZONE, now);
  const startDate = shiftDate(date, -(RECORDED_ACTIVITY_WINDOW_DAYS - 1));
  const history = db.select({ event: events, participation: participations, venue: venues })
    .from(participations).innerJoin(events, eq(events.id, participations.eventId)).innerJoin(venues, eq(venues.id, events.venueId))
    .where(eq(participations.userId, seniorId)).all()
    .filter(({ event, participation }) => {
      const eventDate = localDate(RECORDED_ACTIVITY_TIMEZONE, new Date(event.startsAt));
      return eventDate >= startDate && eventDate <= date && event.startsAt <= now.toISOString() &&
        (participation.status === "joined" || participation.status === "attended");
    }).sort((a, b) => b.event.startsAt.localeCompare(a.event.startsAt) || a.event.id.localeCompare(b.event.id));
  const attendance = history.filter(({ participation }) => participation.status === "attended")
    .map(({ event }) => ({ date: localDate(RECORDED_ACTIVITY_TIMEZONE, new Date(event.startsAt)) }));
  const upcoming = db.select({ event: events, participation: participations, venue: venues })
    .from(participations).innerJoin(events, eq(events.id, participations.eventId)).innerJoin(venues, eq(venues.id, events.venueId))
    .where(and(eq(participations.userId, seniorId), eq(participations.status, "joined"), gt(events.startsAt, now.toISOString())))
    .orderBy(events.startsAt, events.id).all();
  const activityItem = ({ event, participation, venue }: (typeof history)[number]) => ({
    eventId: event.id, title: event.title, categoryTag: event.categoryTag, venueId: venue.id,
    neighborhood: venue.neighborhood, venueName: venue.venueName, locationLabel: venue.locationLabel,
    startsAt: event.startsAt, endsAt: event.endsAt, accessibilityTags: event.accessibilityTags,
    participationStatus: participation.status === "attended" ? "attended" as const : "joined" as const,
  });
  const sections = {
    senior_summary: protectedSection(has("senior_summary"), has("senior_summary") ? {
      seniorId, displayName: account.users.displayName, ageRange: account.user_profiles.ageRange,
      neighborhood: account.user_profiles.neighborhood, timezone: account.users.timezone,
      socialActivityPace: account.user_profiles.socialActivityPace,
      noveltyPreference: account.user_profiles.noveltyPreference,
      requiresStepFreeAccess: account.user_profiles.requiresStepFreeAccess,
      bioIt: account.user_profiles.bioIt, updatedAt: account.user_profiles.updatedAt,
    } : undefined, "Riepilogo profilo non disponibile."),
    connections_count: protectedSection(has("connections_count"), has("connections_count") ? {
      acceptedConnectionsCount: db.select().from(relationships).where(and(
        eq(relationships.status, "accepted"), or(eq(relationships.requesterId, seniorId), eq(relationships.addresseeId, seniorId)),
      )).all().length,
      computedAt: now.toISOString(),
    } : undefined, "Conteggio delle conoscenze non disponibile."),
    upcoming_activities: protectedSection(has("upcoming_activities"), has("upcoming_activities") && upcoming.length ? {
      totalCount: upcoming.length, items: upcoming.map(activityItem),
    } : undefined, "Non ci sono attività future iscritte."),
    activity_history: protectedSection(has("activity_history"), has("activity_history") && history.length ? {
      timezone: RECORDED_ACTIVITY_TIMEZONE, windowDays: RECORDED_ACTIVITY_WINDOW_DAYS,
      windowStartDate: startDate, windowEndDate: date, totalCount: history.length,
      items: history.map(activityItem),
    } : undefined, "Non ci sono attività registrate nel periodo."),
    interests: (() => {
      if (!has("interests")) return protectedSection(false, undefined, "Interessi non condivisi.");
      const explicitInterests = db.select({ tag: interests.tag }).from(interests).where(eq(interests.userId, seniorId)).orderBy(interests.tag).all().map(({ tag }) => tag);
      return protectedSection(true, explicitInterests.length ? {
        explicitInterests, noveltyPreference: account.user_profiles.noveltyPreference,
        socialActivityPace: account.user_profiles.socialActivityPace, updatedAt: account.user_profiles.updatedAt,
      } : undefined, "La persona non ha ancora registrato interessi espliciti.");
    })(),
    synthetic_steps: protectedSection(has("synthetic_steps"), has("synthetic_steps") ? syntheticSteps(seniorId, date, now) : undefined, "Dato sintetico non disponibile."),
    recorded_activity_index: protectedSection(has("recorded_activity_index"), has("recorded_activity_index")
      ? recordedIndex(attendance, startDate, date, now) : undefined,
    `Servono almeno ${RECORDED_ACTIVITY_MIN_DISTINCT_DAYS} giornate distinte con presenza confermata nel periodo.`),
    synthetic_location: (() => {
      if (!has("synthetic_location")) return protectedSection(false, undefined, "Zona non condivisa.");
      const venue = db.select().from(venues).where(eq(venues.neighborhood, account.user_profiles.neighborhood)).orderBy(venues.id).get();
      if (!venue) return protectedSection(true, undefined, "Zona demo non disponibile.");
      return protectedSection(true, {
        neighborhood: venue.neighborhood, approximateAreaLabelIt: `Zona ${venue.neighborhood.replaceAll("_", " ")} (dato sintetico demo)`,
        publicVenueId: venue.id, publicLatitude: venue.publicLatitude, publicLongitude: venue.publicLongitude,
        observedAt: now.toISOString(), sourceMeta: {
          isSynthetic: true as const, source: SYNTHETIC_DATA_SOURCES[0],
          labelIt: "Posizione approssimativa sintetica per la demo",
          disclaimerIt: "Non è una posizione GPS né un indirizzo personale.",
        },
      }, "Zona demo non disponibile.");
    })(),
  };
  return CaregiverSummaryResponseSchema.parse({
    relationshipId: relation.id, seniorId, caregiverId: caregiver.userId,
    relationshipLabelIt: relation.relationshipLabelIt, relationshipStatus: "active",
    timezone: RECORDED_ACTIVITY_TIMEZONE, generatedAt: now.toISOString(),
    nonClinicalDisclaimerIt: CAREGIVER_NON_CLINICAL_DISCLAIMER_IT,
    grantedScopes: grantedScopes(grants), sections,
  });
}

export function grantRequestSchema(input: unknown) {
  return UpdateCaregiverGrantsRequestSchema.parse(input);
}
