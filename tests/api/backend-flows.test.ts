import { generateSQLiteDrizzleJson, generateSQLiteMigration } from "drizzle-kit/api";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { SYNTHETIC_SESSION_RESPONSE, type PersistableProposalRecord } from "@/contracts";
import { getDb } from "@/db/client";
import * as schema from "@/db/schema";
import { ne } from "drizzle-orm";
import { events, profiles, questions } from "@/db/schema";
import { seedDemo } from "@/db/seed";
import { readProfile } from "@/domain/profile";
import { recordAnswer, todayQuestion } from "@/services/daily-question";
import { buildPlanningEnvelope } from "@/engine";
import { plannerProposalService } from "@/services/planner-proposals";
import { invitationsFor, respondInvitation } from "@/services/social";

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
