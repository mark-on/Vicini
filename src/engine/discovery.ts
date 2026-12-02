import { and, eq, gt } from "drizzle-orm";
import type { OrganizeRequestDTO } from "../contracts/planner";
import type { GetProfileResponse } from "../contracts/profile";
import type { SessionUserDTO } from "../contracts/session";
import type { Db } from "../db/client";
import { events, participations, profiles, venues } from "../db/schema";
import { overlapsEnrollment, timeWindow } from "./availability";
import { allowedTime, declaredSlot, proximity } from "./constraints";
import { interestSignals, type Evidence } from "./interest";
import type { Option } from "./options";

export function discoverEvents(db: Db, actor: SessionUserDTO, me: GetProfileResponse, request: OrganizeRequestDTO, connected: Set<string>, excluded: Set<string>, now: Date): Option[] {
  const familiarOnly = (request.objective.noveltyOverride ?? me.profile.noveltyPreference) === "familiar";
  // Only surface a social-opportunity aggregate once at least three opted-in
  // non-connections are present. Smaller counts can single out a person.
  const minimumAnonymousNewPeople = 3;
  const socialExpansion = request.objective.objectiveType === "meet_new_people_via_activity" ||
    (request.objective.objectiveType === "discover_activities" && request.objective.socialGoal === "meet_new_people_via_events");
  return db.select().from(events).innerJoin(venues, eq(venues.id, events.venueId))
    .where(and(eq(events.status, "published"), gt(events.startsAt, now.toISOString()))).orderBy(events.startsAt, events.id).all()
    .flatMap(({ events: event, public_venues: venue }) => {
      if (excluded.has(event.id) || event.organizerId === actor.userId) return [];
      const roster = db.select({ id: participations.userId, visible: profiles.showInEventLists }).from(participations)
        .leftJoin(profiles, eq(participations.userId, profiles.userId)).where(and(eq(participations.eventId, event.id), eq(participations.status, "joined"))).all();
      const spotsRemaining = event.maxParticipants - roster.length;
      const window = timeWindow(new Date(event.startsAt), actor.timezone);
      if (roster.some(({ id }) => id === actor.userId) || spotsRemaining < 1 ||
          !allowedTime(window, request.objective, me.availabilities) ||
          overlapsEnrollment(db, actor.userId, event.startsAt, event.endsAt) ||
          (me.profile.requiresStepFreeAccess && !event.accessibilityTags.includes("senza_barriere"))) return [];
      const fit = interestSignals(me, event.categoryTag);
      const zoneProximity = proximity(me.profile.neighborhood, venue.neighborhood);
      const noveltyBucket = fit.score || event.noveltyLevel === "familiar" ? "familiar" : "stretch";
      if ((familiarOnly && noveltyBucket !== "familiar") || me.profile.socialActivityPace === "low" && event.maxParticipants > 12) return [];
      const visible = roster.filter((member) => member.visible);
      const familiarConnectionsCount = visible.length >= 3 ? visible.filter(({ id }) => connected.has(id)).length : 0;
      const observedNewPeopleCount = visible.length - familiarConnectionsCount;
      const newPeopleCount = visible.length >= 3 && observedNewPeopleCount >= minimumAnonymousNewPeople
        ? observedNewPeopleCount : 0;
      const paceFit = me.profile.socialActivityPace === "low"
        ? (event.maxParticipants <= 8 ? 0.1 : 0)
        : me.profile.socialActivityPace === "moderate"
          ? (event.maxParticipants <= 12 ? 0.05 : 0)
          : (event.maxParticipants >= 8 ? 0.05 : 0);
      const evidence: Evidence[] = [...fit.evidence];
      if (familiarConnectionsCount > 0) evidence.push({ factCode: "FAMILIAR_FACE_PRESENT", factDetail: { familiarConnectionsCount } });
      if (newPeopleCount > 0) evidence.push({ factCode: "NEW_PEOPLE_OPPORTUNITY", factDetail: { newPeopleCount } });
      if (zoneProximity !== "other_zone") evidence.push({ factCode: "SAME_OR_ADJACENT_NEIGHBORHOOD", factDetail: { zoneProximity } });
      if (event.maxParticipants <= 12) evidence.push({ factCode: "LOW_PRESSURE_SMALL_GROUP", factDetail: { maxParticipants: event.maxParticipants } });
      if (declaredSlot(window, me.availabilities)) evidence.push({ factCode: "AVAILABILITY_OVERLAP", factDetail: { timeWindowCode: window } });
      if (event.accessibilityTags.includes("senza_barriere")) evidence.push({ factCode: "ACCESSIBILITY_FIT", factDetail: { accessibilityTag: "senza_barriere" } });
      if (!evidence.length) return [];
      return [{
        candidate: { optionType: "existing_event", categoryTag: event.categoryTag, timeWindowCode: window, noveltyBucket,
          engineScore: Math.min(1, 0.2 + fit.score * 0.55 + (zoneProximity === "same_zone" ? 0.15 : zoneProximity === "adjacent_zone" ? 0.05 : 0)
            + paceFit + (socialExpansion && newPeopleCount ? 0.1 : 0)),
          zoneProximity, optionSignals: { spotsRemaining, maxParticipants: event.maxParticipants, totalJoinedCount: roster.length,
            familiarConnectionsCount, newPeopleCount, accessibilityTags: event.accessibilityTags, hasDailyQuestionMatch: fit.recent } },
        evidence,
        target: { targetType: "existing_event", eventId: event.id, event: {
          id: event.id, title: event.title, categoryTag: event.categoryTag, secondaryTags: event.secondaryTags,
          venueId: venue.id, neighborhood: venue.neighborhood, venueName: venue.venueName, locationLabel: venue.locationLabel,
          publicLatitude: venue.publicLatitude, publicLongitude: venue.publicLongitude, startsAt: event.startsAt, endsAt: event.endsAt,
          maxParticipants: event.maxParticipants, participantCount: roster.length, spotsRemaining, viewerStatus: "none", accessibilityTags: event.accessibilityTags,
        } },
      }];
    });
}
