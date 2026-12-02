import {
  CAREGIVER_DEFAULT_GRANTS,
  PUBLIC_VENUE_PRESETS,
  SYNTHETIC_DAILY_QUESTION_TODAY,
  SYNTHETIC_EVENT_SUMMARY_CERAMICS,
  SYNTHETIC_EVENT_SUMMARY_WALK,
  SYNTHETIC_SESSION_RESPONSE,
} from "../contracts";
import { additionalDailyQuestions } from "./daily-question-catalog";
import type { getDb } from "./client";
import { availabilities, caregiverRelationships, events, interests, participations, profiles, questions, relationships, users, venues } from "./schema";

export function seedDemo(db: ReturnType<typeof getDb>, reference: string) {
  const start = new Date(reference + "T00:00:00.000Z");
  const at = (hours: number) => new Date(start.getTime() + hours * 3600000).toISOString();
  const now = at(0);

  db.transaction((tx) => {
    tx.insert(venues).values(PUBLIC_VENUE_PRESETS.map((venue): typeof venues.$inferInsert => ({ ...venue, accessibilityTags: venue.id === "venue_pv_montanelli" ? ["senza_barriere", "vicino_mezzi"] : [] }))).onConflictDoNothing().run();
    for (const persona of SYNTHETIC_SESSION_RESPONSE.demoPersonas) {
      tx.insert(users).values({
        id: persona.userId, email: persona.userId + "@example.invalid", role: persona.role,
        displayName: persona.displayName, demoNote: persona.shortRoleNoteIt, createdAt: now,
      }).onConflictDoNothing().run();
      if (persona.ageRange && persona.neighborhood) {
        tx.insert(profiles).values({
          userId: persona.userId, ageRange: persona.ageRange, neighborhood: persona.neighborhood,
          discoverable: persona.userId === "usr_carlo",
          requiresStepFreeAccess: persona.userId === "usr_lucia",
          allowGroupPlanningInterests: ["usr_anna", "usr_giuseppe"].includes(persona.userId),
          allowGroupPlanningAvailability: persona.userId === "usr_giuseppe", updatedAt: now,
        }).onConflictDoNothing().run();
      }
    }
    const caregiverPersonas = [
      { userId: "usr_luca", displayName: "Luca Rossi", shortRoleNoteIt: "Caregiver demo con accesso granulare autorizzato da Maria" },
      { userId: "usr_sara", displayName: "Sara Bianchi", shortRoleNoteIt: "Caregiver demo con accesso limitato e una relazione revocata" },
    ];
    for (const persona of caregiverPersonas) {
      tx.insert(users).values({
        id: persona.userId, email: persona.userId + "@example.invalid", role: "caregiver",
        displayName: persona.displayName, demoNote: persona.shortRoleNoteIt, createdAt: now,
      }).onConflictDoNothing().run();
    }
    tx.insert(interests).values([
      { userId: "usr_maria", tag: "lettura", updatedAt: now },
      { userId: "usr_maria", tag: "passeggiate", updatedAt: now },
      { userId: "usr_giuseppe", tag: "passeggiate", updatedAt: now },
      { userId: "usr_anna", tag: "laboratorio_creativo", updatedAt: now },
      { userId: "usr_carlo", tag: "laboratorio_creativo", updatedAt: now },
    ]).onConflictDoNothing().run();
    tx.insert(availabilities).values([
      { userId: "usr_maria", dayGroup: "weekday", timeSlot: "morning" },
      { userId: "usr_giuseppe", dayGroup: "weekday", timeSlot: "morning" },
      { userId: "usr_anna", dayGroup: "weekday", timeSlot: "afternoon" },
    ]).onConflictDoNothing().run();
    for (const neighbor of ["usr_anna", "usr_giuseppe"]) {
      tx.insert(relationships).values({
        id: "rel_maria_" + neighbor, pairKey: [neighbor, "usr_maria"].sort().join(":"),
        requesterId: "usr_maria", addresseeId: neighbor, status: "accepted", createdAt: now, updatedAt: now,
      }).onConflictDoNothing().run();
    }
    const mariaGrants = { ...CAREGIVER_DEFAULT_GRANTS, senior_summary: true, connections_count: true,
      upcoming_activities: true, activity_history: true, interests: true, synthetic_steps: true,
      recorded_activity_index: true };
    const giuseppeGrants = { ...CAREGIVER_DEFAULT_GRANTS, senior_summary: true, synthetic_location: true };
    const revokedGrants = { ...CAREGIVER_DEFAULT_GRANTS };
    for (const relation of [
      { id: "cgr_maria_luca", seniorUserId: "usr_maria", caregiverUserId: "usr_luca", label: "Caregiver demo", status: "active" as const, grants: mariaGrants, revokedAt: null },
      { id: "cgr_giuseppe_sara", seniorUserId: "usr_giuseppe", caregiverUserId: "usr_sara", label: "Caregiver demo", status: "active" as const, grants: giuseppeGrants, revokedAt: null },
      { id: "cgr_lucia_sara", seniorUserId: "usr_lucia", caregiverUserId: "usr_sara", label: "Caregiver demo revocato", status: "revoked" as const, grants: revokedGrants, revokedAt: now },
    ]) {
      tx.insert(caregiverRelationships).values({ id: relation.id, seniorUserId: relation.seniorUserId,
        caregiverUserId: relation.caregiverUserId, relationshipLabelIt: relation.label, status: relation.status,
        grants: relation.grants, updatedAt: now, revokedAt: relation.revokedAt }).onConflictDoNothing().run();
    }
    for (const question of additionalDailyQuestions) tx.insert(questions).values({ id: question.id, question }).onConflictDoNothing().run();
    const question = SYNTHETIC_DAILY_QUESTION_TODAY.question;
    if (question) tx.insert(questions).values({ id: question.id, question: { ...question, presentationType: "text_options", options: question.options.map((option) => ({ ...option, imageAssetPath: null })) } }).onConflictDoNothing().run();
    const examples = [
      { example: SYNTHETIC_EVENT_SUMMARY_WALK, organizerId: "usr_giuseppe", hour: 81,
        description: "Incontro di quartiere per una passeggiata tranquilla ai giardini." },
      { example: SYNTHETIC_EVENT_SUMMARY_CERAMICS, organizerId: "usr_carlo", hour: 110,
        description: "Laboratorio di quartiere aperto anche a chi parte da zero." },
    ];
    for (const { example, organizerId, hour, description } of examples) {
      tx.insert(events).values({
        id: example.id, title: example.title, description, organizerId, venueId: example.venueId,
        categoryTag: example.categoryTag, secondaryTags: example.secondaryTags, accessibilityTags: example.accessibilityTags,
        startsAt: at(hour), endsAt: at(hour + 2), maxParticipants: example.maxParticipants, createdAt: now,
        noveltyLevel: example.categoryTag === "laboratorio_creativo" ? "gentle_stretch" : "familiar",
      }).onConflictDoNothing().run();
      tx.insert(participations).values({
        eventId: example.id, userId: organizerId, status: "joined", joinedAt: now, updatedAt: now,
      }).onConflictDoNothing().run();
    }
    const recordedHistory = [
      { id: "evt_demo_maria_history_1", daysAgo: 3, title: "Letture al circolo", categoryTag: "lettura" as const, venueId: "venue_pv_biblioteca" as const },
      { id: "evt_demo_maria_history_2", daysAgo: 10, title: "Passeggiata ai giardini", categoryTag: "passeggiate" as const, venueId: "venue_pv_montanelli" as const },
      { id: "evt_demo_maria_history_3", daysAgo: 19, title: "Caffè e conversazione", categoryTag: "caffe_chiacchiere" as const, venueId: "venue_br_braidense" as const },
    ];
    for (const [index, item] of recordedHistory.entries()) {
      const startsAt = at(-24 * item.daysAgo + 11);
      tx.insert(events).values({ id: item.id, title: item.title, description: "Attività demo con presenza confermata.",
        organizerId: "usr_maria", categoryTag: item.categoryTag, secondaryTags: [], venueId: item.venueId,
        startsAt, endsAt: at(-24 * item.daysAgo + 13), maxParticipants: 8, accessibilityTags: [], createdAt: now,
      }).onConflictDoNothing().run();
      tx.insert(participations).values({ eventId: item.id, userId: "usr_maria", status: "attended",
        joinedAt: startsAt, updatedAt: at(-24 * item.daysAgo + 13) }).onConflictDoNothing().run();
      if (index === 0) {
        tx.insert(participations).values({ eventId: item.id, userId: "usr_anna", status: "attended",
          joinedAt: startsAt, updatedAt: at(-24 * item.daysAgo + 13) }).onConflictDoNothing().run();
      }
    }
  }, { behavior: "immediate" });
}
