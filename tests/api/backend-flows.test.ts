import { generateSQLiteDrizzleJson, generateSQLiteMigration } from "drizzle-kit/api";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { eq, ne } from "drizzle-orm";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { SYNTHETIC_EVENT_SUMMARY_WALK, SYNTHETIC_SESSION_RESPONSE, type PersistableProposalRecord } from "@/contracts";
import { getDb } from "@/db/client";
import * as schema from "@/db/schema";
import { events, participations, profiles, proposals, questions, users } from "@/db/schema";
import { seedDemo } from "@/db/seed";
import { readProfile } from "@/domain/profile";
import { recordAnswer, todayQuestion } from "@/services/daily-question";
import { buildPlanningEnvelope } from "@/engine";
import { insertEvent } from "@/services/events";
import { plannerProposalService } from "@/services/planner-proposals";
import { invitationsFor, requestConnection, respondConnection, respondInvitation } from "@/services/social";

const directory = mkdtempSync(join(tmpdir(), "vicini-proposal-test-"));
const database = join(directory, "test.db");

let opened = false;

beforeAll(async () => {
  vi.stubEnv("DATABASE_URL", database);
  const empty = await generateSQLiteDrizzleJson({});
  const current = await generateSQLiteDrizzleJson(schema);
  const statements = await generateSQLiteMigration(empty, current);
  const db = getDb();
  opened = true;
  db.$client.exec(statements.join("\n"));
  seedDemo(db, new Date().toISOString().slice(0, 10));
  db.update(questions).set({ isActive: false }).where(ne(questions.id, "dq_10")).run();
});

afterAll(() => {
  if (opened) getDb().$client.close();
  vi.unstubAllEnvs();
  rmSync(directory, { recursive: true, force: true });
});

it("checks current consent and independently enrolls invitees after an idempotent confirmation", async () => {
  const organizer = SYNTHETIC_SESSION_RESPONSE.activeUser!;
  const envelope = buildPlanningEnvelope(organizer.userId, {
    objective: { objectiveType: "organize_neighbors_activity", maxSelections: 1, preferredDayGroup: "weekday", strictTimeConstraint: true },
    neighborConnectionIds: ["usr_anna", "usr_giuseppe"],
  });
  expect(new Set(envelope.plannerContext.feasibleOptions.map((option) => option.categoryTag)).size).toBeGreaterThan(1);
  expect(JSON.stringify(envelope.plannerContext)).not.toContain("usr_");
  const target = Object.values(envelope.pseudonymMap).find((option) => option.targetType === "neighbor_activity_draft");
  if (target?.targetType !== "neighbor_activity_draft") throw new Error("Missing draft");
  const { venueId, title, description, categoryTag, startsAt, endsAt, maxParticipants, accessibilityTags } = target.activityDraft;
  const record: PersistableProposalRecord = {
    proposalId: "prop_test",
    envelopeId: envelope.envelopeId,
    ownerUserId: organizer.userId,
    objectiveType: "organize_neighbors_activity",
    proposalType: "neighbor_activity_draft",
    requiresConfirmationAction: "create_and_invite_event",
    stateFingerprint: envelope.stateFingerprint,
    createdAt: envelope.createdAt,
    expiresAt: envelope.expiresAt,
    authoritativeTarget: {
      action: "create_and_invite_event", venueId, title, description, categoryTag, startsAt, endsAt,
      timeWindowCode: target.timeWindowCode, maxParticipants, accessibilityTags,
      participantSnapshots: target.participantRevalidationSnapshots,
    },
  };
  const db = getDb();
  const initialCount = db.select().from(events).all().length;
  await plannerProposalService.savePendingProposals([record]);
  const confirm = async (actor: string) => plannerProposalService.confirmProposal(actor, { proposalId: record.proposalId });
  await expect(confirm("usr_anna")).rejects.toMatchObject({ code: "FORBIDDEN_OWNERSHIP" });
  db.update(profiles).set({ allowGroupPlanningAvailability: false }).where(eq(profiles.userId, "usr_giuseppe")).run();
  await expect(confirm(organizer.userId)).rejects.toMatchObject({ code: "PROPOSAL_STALE" });
  expect(db.select().from(events).all()).toHaveLength(initialCount);
  db.update(profiles).set({ allowGroupPlanningAvailability: true }).where(eq(profiles.userId, "usr_giuseppe")).run();
  const first = await confirm(organizer.userId);
  const replay = await confirm(organizer.userId);
  expect(replay).toEqual({ ...first, idempotentReplay: true });
  expect(db.select().from(events).all()).toHaveLength(initialCount + 1);
  if (first.action !== "create_and_invite_event") throw new Error("Wrong action");
  expect(first.createdEvent.event.participantCount).toBe(1);
  const [invitation] = invitationsFor(db, "usr_anna", "received", first.createdEvent.event.id);
  if (!invitation) throw new Error("Missing invitation");
  expect(invitation.status).toBe("pending");
  expect(respondInvitation("usr_anna", invitation.id, "accept")).toMatchObject({ status: "accepted", participantCount: 2 });
});

it("returns public event proposals for social expansion and never recommends people", async () => {
  const db = getDb();
  const now = new Date();
  const eventId = SYNTHETIC_EVENT_SUMMARY_WALK.id;
  for (const [index, displayName] of ["Elena", "Paolo", "Marta", "Gino"].entries()) {
    const userId = `usr_event_guest_${index}`;
    db.insert(users).values({ id: userId, email: `${userId}@example.invalid`, role: "senior", displayName,
      demoNote: "Synthetic social expansion test", createdAt: now.toISOString() }).onConflictDoNothing().run();
    db.insert(profiles).values({ userId, ageRange: "70-79", neighborhood: "porta_venezia", updatedAt: now.toISOString() })
      .onConflictDoNothing().run();
    db.insert(participations).values({ eventId, userId, status: "joined", joinedAt: now.toISOString(), updatedAt: now.toISOString() })
      .onConflictDoNothing().run();
  }
  db.update(profiles).set({ showInEventLists: false }).where(eq(profiles.userId, "usr_event_guest_3")).run();
  // The event organizer and Anna are accepted connections. Three additional
  // opted-in participants form the aggregate; a fourth has opted out.
  db.insert(participations).values({ eventId, userId: "usr_anna", status: "joined", joinedAt: now.toISOString(), updatedAt: now.toISOString() })
    .onConflictDoNothing().run();

  const actor = SYNTHETIC_SESSION_RESPONSE.activeUser!;
  const meetPeople = buildPlanningEnvelope(actor.userId, {
    objective: { objectiveType: "meet_new_people_via_activity", maxSelections: 5,
      preferredDayGroup: "any", strictTimeConstraint: false },
  }, now);
  const eventTarget = Object.values(meetPeople.pseudonymMap).find((target) => target.targetType === "existing_event" && target.eventId === eventId);
  expect(eventTarget?.targetType).toBe("existing_event");
  expect(meetPeople.plannerContext.feasibleOptions.every((option) => option.optionType === "existing_event")).toBe(true);
  const socialCandidate = meetPeople.plannerContext.feasibleOptions.find((option) => {
    const target = meetPeople.pseudonymMap[option.optionToken];
    return option.optionType === "existing_event" && target?.targetType === "existing_event" && target.eventId === eventId;
  });
  expect(socialCandidate?.optionSignals).toMatchObject({ newPeopleCount: 3 });
  expect(socialCandidate?.evidence).toContainEqual(expect.objectContaining({ factCode: "NEW_PEOPLE_OPPORTUNITY", factDetail: { newPeopleCount: 3 } }));
  expect(JSON.stringify(meetPeople)).not.toContain("usr_event_guest_");
  expect(JSON.stringify(meetPeople)).not.toContain("Elena");
  const proposal = {
    proposalId: "prop_social_event", envelopeId: meetPeople.envelopeId, ownerUserId: actor.userId,
    objectiveType: "meet_new_people_via_activity" as const, proposalType: "existing_event" as const,
    requiresConfirmationAction: "join_event" as const, stateFingerprint: meetPeople.stateFingerprint,
    createdAt: meetPeople.createdAt, expiresAt: meetPeople.expiresAt,
    authoritativeTarget: { action: "join_event" as const, eventId },
  };
  await plannerProposalService.savePendingProposals([proposal]);
  const confirmed = await plannerProposalService.confirmProposal(actor.userId, { proposalId: proposal.proposalId });
  const replay = await plannerProposalService.confirmProposal(actor.userId, { proposalId: proposal.proposalId });
  expect(confirmed.action).toBe("join_event");
  expect(replay).toEqual({ ...confirmed, idempotentReplay: true });

  const socialGoal = buildPlanningEnvelope(actor.userId, {
    objective: { objectiveType: "discover_activities", socialGoal: "meet_new_people_via_events", maxSelections: 5,
      preferredDayGroup: "any", strictTimeConstraint: false },
  }, now);
  expect(socialGoal.plannerContext.feasibleOptions.length).toBeGreaterThan(0);
  expect(socialGoal.plannerContext.feasibleOptions.every((option) => option.optionType === "existing_event")).toBe(true);
});

it("keeps explicit connection management independent of the Planner", () => {
  const request = requestConnection("usr_maria", "usr_carlo");
  expect(request).toMatchObject({ targetUserId: "usr_carlo", status: "pending" });
  expect(respondConnection("usr_carlo", request.relationshipId, "accept")).toEqual({
    relationshipId: request.relationshipId, status: "accepted",
  });
});

it("rejects legacy pending person-targeted proposals without creating a connection", async () => {
  const db = getDb();
  const now = new Date().toISOString();
  const legacy = {
    proposalId: "prop_legacy_person", envelopeId: "ctx_legacy_123", ownerUserId: "usr_maria",
    objectiveType: "discover_people", proposalType: "discoverable_person", requiresConfirmationAction: "request_connection",
    stateFingerprint: "legacy-fingerprint", createdAt: now, expiresAt: new Date(Date.now() + 60000).toISOString(),
    authoritativeTarget: { action: "request_connection", targetUserId: "usr_carlo" },
  };
  db.insert(proposals).values({ proposalId: "prop_legacy_person", ownerUserId: "usr_maria", snapshot: legacy as never,
    status: "pending", expiresAt: legacy.expiresAt }).run();
  const before = db.select().from(schema.relationships).all().length;
  expect(() => plannerProposalService.confirmProposal("usr_maria", { proposalId: "prop_legacy_person" }))
    .toThrow(expect.objectContaining({ code: "PROPOSAL_STALE" }));
  expect(db.select().from(schema.relationships).all()).toHaveLength(before);
  expect(db.select().from(proposals).where(eq(proposals.proposalId, "prop_legacy_person")).get()?.status).toBe("pending");
});


it("recomputes Daily Question signals after replay and revision", () => {
  const active = SYNTHETIC_SESSION_RESPONSE.activeUser!;
  const actor = { ...active, userId: "usr_anna", displayName: "Anna Conti" };
  const { question, scheduledDate } = todayQuestion(actor);
  if (!question) throw new Error("Missing Daily Question");
  const answer = { questionId: question.id, scheduledDate, status: "answered" as const,
    selectedOptionId: "dq_10_lettura", allowRevision: false };
  expect(recordAnswer(actor, answer).idempotentReplay).toBe(false);
  const initial = readProfile(actor.userId);
  expect(initial.inferredInterests).toContainEqual(expect.objectContaining({ tag: "lettura", inferredWeight: 0.4 }));
  expect(recordAnswer(actor, answer).idempotentReplay).toBe(true);
  expect(readProfile(actor.userId).inferredInterests).toEqual(initial.inferredInterests);
  expect(recordAnswer(actor, { ...answer, selectedOptionId: "dq_10_ceramica", allowRevision: true }).revisionApplied).toBe(true);
  const revised = readProfile(actor.userId);
  expect(revised.inferredInterests).toEqual([expect.objectContaining({ tag: "laboratorio_creativo", inferredWeight: 0.4 })]);
  expect(revised.explicitInterests).toEqual(initial.explicitInterests);
});


it("allows event creation starting at tomorrow's midnight in Rome", () => {
  const now = "2026-12-02T22:30:00.000Z";
  const request = {
    title: "Lettura di quartiere", description: "Incontro di lettura tra vicini.",
    categoryTag: "lettura" as const, secondaryTags: [], accessibilityTags: [],
    venueId: "venue_pv_biblioteca" as const, maxParticipants: 4,
    startsAt: "2026-12-02T22:45:00.000Z", endsAt: "2026-12-02T23:45:00.000Z",
  };
  expect(() => insertEvent(getDb(), "usr_maria", request, now)).toThrow(
    "Scegli una data da domani in poi.",
  );
  const startsAt = "2026-12-02T23:00:00.000Z";
  const result = insertEvent(getDb(), "usr_maria", { ...request, startsAt }, now);
  expect(result.event.startsAt).toBe(startsAt);
});
