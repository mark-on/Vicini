import {
  PUBLIC_VENUE_PRESETS,
  SYNTHETIC_DAILY_QUESTION_TODAY,
  SYNTHETIC_EVENT_SUMMARY_CERAMICS,
  SYNTHETIC_EVENT_SUMMARY_WALK,
  SYNTHETIC_SESSION_RESPONSE,
} from "../contracts";
import { additionalDailyQuestions } from "./daily-question-catalog";
import type { getDb } from "./client";
import { availabilities, events, interests, participations, profiles, questions, relationships, users, venues } from "./schema";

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
  }, { behavior: "immediate" });
}
