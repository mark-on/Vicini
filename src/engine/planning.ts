import { and, eq, inArray } from "drizzle-orm";
import type { OrganizeRequestDTO, SuggestedParticipantDTO, ParticipantRevalidationSnapshot } from "../contracts/planner";
import type { GetProfileResponse } from "../contracts/profile";
import type { SessionUserDTO } from "../contracts/session";
import type { InterestTag } from "../contracts/taxonomy";
import type { Db } from "../db/client";
import { availabilities, interests, profiles, users, venues } from "../db/schema";
import { addDaysToDateStr, minimumEventDate } from "../lib/event-date";
import { overlapsEnrollment, timeWindow } from "./availability";
import { allowedTime, declaredSlot, proximity } from "./constraints";
import { interestSignals, type Evidence } from "./interest";
import type { Option } from "./options";

const templates: { tag: InterestTag; title: string; venueId: typeof venues.$inferSelect.id; stretch: boolean }[] = [
  { tag: "passeggiate", title: "Passeggiata tranquilla insieme", venueId: "venue_pv_montanelli", stretch: false },
  { tag: "laboratorio_creativo", title: "Laboratorio creativo tra vicini", venueId: "venue_cs_valvassori", stretch: true },
  { tag: "lettura", title: "Letture tra vicini", venueId: "venue_pv_biblioteca", stretch: false },
];

export function planNeighbors(db: Db, actor: SessionUserDTO, me: GetProfileResponse, request: OrganizeRequestDTO, neighbors: Set<string>, now: Date): Option[] {
  const exclusions = new Set(request.excludeIds);
  const selected = [...new Set(request.neighborConnectionIds ?? [...neighbors])].filter((id) => !exclusions.has(id));
  if (!selected.length) return [];
  const people = db.select().from(profiles).innerJoin(users, eq(users.id, profiles.userId))
    .where(and(inArray(users.id, selected), eq(users.role, "senior"))).orderBy(users.id).all().slice(0, 4)
    .map((person) => ({ ...person, slots: person.user_profiles.allowGroupPlanningAvailability
      ? db.select().from(availabilities).where(eq(availabilities.userId, person.users.id)).all() : [] }));
  const places = new Map(db.select().from(venues).all().map((place) => [place.id, place]));
  const options: Option[] = [];
  const firstDate = minimumEventDate(now);
  for (let day = 0; day < 7; day++) {
    const date = addDaysToDateStr(firstDate, day);
    for (const hour of [9, 14]) {
      const starts = new Date(`${date}T00:00:00.000Z`);
      starts.setUTCHours(hour);
      const start = starts.toISOString();
      const end = new Date(starts.getTime() + 90 * 60000).toISOString();
      const window = timeWindow(starts, actor.timezone);
      if (!allowedTime(window, request.objective, me.availabilities) || overlapsEnrollment(db, actor.userId, start, end)) continue;
      const eligible = people.filter((person) => !person.slots.length ||
        (declaredSlot(window, person.slots) && !overlapsEnrollment(db, person.users.id, start, end)));
      if (!eligible.length || (request.neighborConnectionIds && eligible.length !== selected.length)) continue;
      for (const template of templates) {
        const place = places.get(template.venueId);
        if (!place) continue;
        const needsAccess = me.profile.requiresStepFreeAccess || eligible.some((p) => p.user_profiles.requiresStepFreeAccess);
        if (needsAccess && !place.accessibilityTags.includes("senza_barriere")) continue;
        const fit = interestSignals(me, template.tag);
        const noveltyBucket = template.stretch && fit.score === 0 ? "stretch" : "familiar";
        if ((request.objective.noveltyOverride ?? me.profile.noveltyPreference) === "familiar" && noveltyBucket === "stretch") continue;
        const zoneProximity = proximity(me.profile.neighborhood, place.neighborhood);
        const consented = eligible.filter((person) => person.user_profiles.allowGroupPlanningInterests);
        const supporters = consented.length >= 3 ? db.select({ id: interests.userId }).from(interests)
          .where(and(eq(interests.tag, template.tag), inArray(interests.userId, consented.map((person) => person.users.id)))).all() : [];
        const groupAffinity = supporters.length >= 3;
        const snapshots: ParticipantRevalidationSnapshot[] = eligible.map((p) => ({
          userId: p.users.id, expectedAvailabilityStatus: p.slots.length ? "compatible" : "unknown",
          reliedOnAvailabilityConsent: p.slots.length > 0,
          reliedOnInterestConsent: groupAffinity && supporters.some(({ id }) => id === p.users.id),
        }));
        const suggestedParticipants: SuggestedParticipantDTO[] = eligible.map((p, index) => ({
          userId: p.users.id, displayName: p.users.displayName, neighborhood: p.user_profiles.neighborhood,
          availabilityStatus: snapshots[index]!.expectedAvailabilityStatus,
        }));
        const maxParticipants = eligible.length + 1;
        const evidence: Evidence[] = [...fit.evidence, { factCode: "LOW_PRESSURE_SMALL_GROUP", factDetail: { maxParticipants } }];
        if (place.accessibilityTags.includes("senza_barriere")) evidence.push({ factCode: "ACCESSIBILITY_FIT", factDetail: { accessibilityTag: "senza_barriere" } });
        if (groupAffinity) evidence.push({ factCode: "GROUP_SHARED_AFFINITY", factDetail: {
          sharedInterestTag: template.tag, consentedMemberCount: supporters.length,
        } });
        const ownFit = declaredSlot(window, me.availabilities);
        if (ownFit) evidence.push({ factCode: "AVAILABILITY_OVERLAP", factDetail: { timeWindowCode: window } });
        const preferred = request.objective.preferredDayGroup === "any" || window.startsWith(request.objective.preferredDayGroup + "_");
        options.push({
          candidate: { optionType: "neighbor_activity_bundle", categoryTag: template.tag, timeWindowCode: window,
            noveltyBucket, zoneProximity, engineScore: Math.min(1, 0.2 + fit.score * 0.45 + (ownFit ? 0.15 : 0) +
              (preferred ? 0.1 : 0) + (zoneProximity === "same_zone" ? 0.1 : 0) + (groupAffinity ? 0.1 : 0)),
            optionSignals: { invitedCount: eligible.length, totalGroupSize: maxParticipants, confirmedSlotCompatibleCount: ownFit ? 1 : 0,
              unknownAvailabilityCount: eligible.length + (ownFit ? 0 : 1), consentedInterestCount: groupAffinity ? supporters.length : 0, sharedInterestTags: groupAffinity ? [template.tag] : [],
              accessibilityTags: place.accessibilityTags, createsNewEvent: true, hasQuietConnectionIncluded: false } },
          evidence,
          target: { targetType: "neighbor_activity_draft", draftId: `${template.tag}_${starts.getTime()}`,
            timeWindowCode: window, participantRevalidationSnapshots: snapshots,
            activityDraft: { title: template.title, description: "Proposta per trascorrere del tempo insieme nel quartiere.",
              categoryTag: template.tag, venueId: place.id, neighborhood: place.neighborhood, venueName: place.venueName,
              locationLabel: place.locationLabel, publicLatitude: place.publicLatitude, publicLongitude: place.publicLongitude,
              accessibilityTags: place.accessibilityTags, startsAt: start, endsAt: end, maxParticipants,
              suggestedParticipants, availabilitySummaryIt: "Ogni invitato conferma personalmente la propria partecipazione." } },
        });
      }
    }
  }
  return options;
}
