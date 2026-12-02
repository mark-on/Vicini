import { createHash, randomBytes } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { generateSQLiteDrizzleJson, generateSQLiteMigration } from "drizzle-kit/api";
import { eq, ne } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ConfirmProposalResponseSchema,
  OrganizationPlanDTOSchema,
  SYNTHETIC_SESSION_RESPONSE,
} from "@/contracts";
import { getDb } from "@/db/client";
import * as schema from "@/db/schema";
import { events, participations, profiles, questions, relationships, sessions, users } from "@/db/schema";
import { seedDemo } from "@/db/seed";
import { recordAnswer, todayQuestion } from "@/services/daily-question";
import { respondInvitation } from "@/services/social";

let currentCookieToken: string | undefined;

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === "vicini_session" && currentCookieToken
        ? { name, value: currentCookieToken }
        : undefined,
    set: () => {},
  }),
}));

import { POST as organizePost } from "@/app/api/planner/organize/route";
import { POST as confirmPost } from "@/app/api/planner/proposals/[proposalId]/confirm/route";

const directory = mkdtempSync(join(tmpdir(), "vicini-planner-api-test-"));
const database = join(directory, "test.db");

let opened = false;
const sessionTokens = new Map<string, string>();

function issueSessionFor(userId: string): string {
  const existing = sessionTokens.get(userId);
  if (existing) return existing;
  const raw = randomBytes(32).toString("hex");
  const tokenHash = createHash("sha256").update(raw).digest("hex");
  getDb()
    .insert(sessions)
    .values({
      tokenHash,
      userId,
      expiresAt: new Date(Date.now() + 3600_000).toISOString(),
    })
    .run();
  sessionTokens.set(userId, raw);
  return raw;
}

function asUser(userId?: string): void {
  currentCookieToken = userId ? issueSessionFor(userId) : undefined;
}

async function callOrganize(body: unknown) {
  const res = await organizePost(
    new Request("http://127.0.0.1:3000/api/planner/organize", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  );
  return { status: res.status, json: (await res.json()) as { ok: boolean; data?: unknown; error?: { code: string } } };
}

async function callConfirm(proposalId: string, body?: unknown) {
  const res = await confirmPost(
    new Request(`http://127.0.0.1:3000/api/planner/proposals/${proposalId}/confirm`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
    { params: Promise.resolve({ proposalId }) },
  );
  return { status: res.status, json: (await res.json()) as { ok: boolean; data?: unknown; error?: { code: string } } };
}

beforeAll(async () => {
  vi.stubEnv("DATABASE_URL", database);
  vi.stubEnv("DEMO_MODE", "true");
  const empty = await generateSQLiteDrizzleJson({});
  const current = await generateSQLiteDrizzleJson(schema);
  const statements = await generateSQLiteMigration(empty, current);
  const db = getDb();
  opened = true;
  db.$client.exec(statements.join("\n"));
  seedDemo(db, new Date().toISOString().slice(0, 10));
  db.update(questions).set({ isActive: false }).where(ne(questions.id, "dq_10")).run();
  db.insert(users)
    .values({
      id: "usr_caregiver_test",
      email: "caregiver@example.invalid",
      role: "caregiver",
      displayName: "Elena Caregiver",
      demoNote: "Caregiver di test",
      createdAt: new Date().toISOString(),
    })
    .onConflictDoNothing()
    .run();
});

beforeEach(() => {
  vi.stubEnv("VICINI_LLM_PROVIDER", "");
  vi.unstubAllGlobals();
  asUser(undefined);
});

afterAll(() => {
  if (opened) getDb().$client.close();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  rmSync(directory, { recursive: true, force: true });
});

describe("Planner HTTP Routes End-to-End Integration (T2.2)", () => {
  it("enforces senior session auth, strict Zod schemas, and NOT_CONNECTED guard", async () => {
    // Unauthenticated -> 401
    const unauth = await callOrganize({
      objective: { objectiveType: "discover_activities", maxSelections: 2 },
    });
    expect(unauth.status).toBe(401);
    expect(unauth.json.error?.code).toBe("UNAUTHENTICATED");

    const unauthConfirm = await callConfirm("prop_missing", {});
    expect(unauthConfirm.status).toBe(401);

    // Caregiver role -> 403 FORBIDDEN_ROLE
    asUser("usr_caregiver_test");
    const caregiverRes = await callOrganize({
      objective: { objectiveType: "discover_activities", maxSelections: 2 },
    });
    expect(caregiverRes.status).toBe(403);
    expect(caregiverRes.json.error?.code).toBe("FORBIDDEN_ROLE");

    // Senior with invalid request body -> 400 VALIDATION_ERROR
    asUser("usr_maria");
    const invalidOrganize = await callOrganize({
      objective: { objectiveType: "discover_activities", maxSelections: 99 },
    });
    expect(invalidOrganize.status).toBe(400);
    expect(invalidOrganize.json.error?.code).toBe("VALIDATION_ERROR");

    // Senior trying to inject authoritative fields on confirm -> 400 VALIDATION_ERROR
    const invalidConfirm = await callConfirm("prop_any", {
      eventId: "evt_passeggiata_01",
    });
    expect(invalidConfirm.status).toBe(400);
    expect(invalidConfirm.json.error?.code).toBe("VALIDATION_ERROR");

    // Senior passing non-connected user in neighborConnectionIds -> 403 NOT_CONNECTED
    const notConnected = await callOrganize({
      objective: { objectiveType: "organize_neighbors_activity", maxSelections: 1 },
      neighborConnectionIds: ["usr_carlo"],
    });
    expect(notConnected.status).toBe(403);
    expect(notConnected.json.error?.code).toBe("NOT_CONNECTED");
  });

  it("Strategy 3 (discover_activities): adapts to Daily Question via mocked Gemini inference, preserves zero pre-confirm writes, and confirms idempotently", async () => {
    const maria = SYNTHETIC_SESSION_RESPONSE.activeUser!;
    const { question, scheduledDate } = todayQuestion(maria);
    expect(question?.id).toBe("dq_10");
    recordAnswer(maria, {
      questionId: question!.id,
      scheduledDate,
      status: "answered",
      selectedOptionId: "dq_10_ceramica",
      allowRevision: false,
    });

    vi.stubEnv("VICINI_LLM_PROVIDER", "gemini");
    vi.stubEnv("VICINI_LLM_MODEL", "gemini-3.5-flash-lite");
    vi.stubEnv("GEMINI_API_KEY", "test-route-gemini-key");

    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url, init) => {
        const body = JSON.parse(String(init?.body ?? "{}")) as {
          contents?: Array<{ parts?: Array<{ text?: string }> }>;
        };
        const ctx = JSON.parse(body.contents?.[0]?.parts?.[0]?.text ?? "{}") as {
          feasibleOptions: Array<{
            optionToken: string;
            categoryTag?: string;
            engineRank: number;
            evidence: Array<{ evidenceId: string; factCode: string }>;
          }>;
        };
        // Verify zero PII in outbound request
        expect(JSON.stringify(ctx)).not.toMatch(/usr_|Maria|Giuseppe|Anna|Carlo|45\.47/);

        const ceramicsOpt = ctx.feasibleOptions.find(
          (o) => o.categoryTag === "laboratorio_creativo",
        );
        const dqEv = ceramicsOpt?.evidence.find(
          (e) => e.factCode === "DAILY_QUESTION_ALIGNMENT",
        );
        const topOpt = ctx.feasibleOptions.find((o) => o.engineRank === 1);
        if (!ceramicsOpt || !dqEv || !topOpt) {
          throw new Error("Expected ceramics Daily Question option and rank 1 option");
        }

        return new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        overallBalanceGoal: "GENTLE_NOVELTY",
                        selections: [
                          {
                            optionToken: ceramicsOpt.optionToken,
                            citedEvidenceIds: [dqEv.evidenceId],
                            balanceGoal: "GENTLE_NOVELTY",
                            overrideTopRankReason:
                              ceramicsOpt.engineRank > 1
                                ? "DAILY_QUESTION_PRIORITY"
                                : "NONE_TOP_RANK",
                          },
                          {
                            optionToken: topOpt.optionToken,
                            citedEvidenceIds: [topOpt.evidence[0]!.evidenceId],
                            balanceGoal: "COMFORT_AND_FAMILIARITY",
                            overrideTopRankReason: "NONE_TOP_RANK",
                          },
                        ],
                      }),
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }),
    );

    const db = getDb();
    const participationsBefore = db.select().from(participations).all().length;

    asUser("usr_maria");
    const orgRes = await callOrganize({
      objective: {
        objectiveType: "discover_activities",
        preferredDayGroup: "any",
        strictTimeConstraint: false,
        maxSelections: 2,
      },
    });
    expect(orgRes.status).toBe(200);
    const plan = OrganizationPlanDTOSchema.parse(orgRes.json.data);
    expect(plan.status).toBe("proposals_ready");
    expect(plan.decisionSource).toBe("llm_organizer");
    expect(plan.adaptedFromDailyQuestion).toBe(true);
    expect(plan.proposals[0]?.proposalType).toBe("existing_event");
    if (plan.proposals[0]?.proposalType === "existing_event") {
      expect(plan.proposals[0].event.id).toBe("evt_ceramica_01");
    }

    // Zero domain-table writes prior to explicit confirmation
    expect(db.select().from(participations).all()).toHaveLength(participationsBefore);

    // Cross-user confirm blocked -> 403 FORBIDDEN_OWNERSHIP
    asUser("usr_anna");
    const wrongOwner = await callConfirm(plan.proposals[0]!.proposalId, {});
    expect(wrongOwner.status).toBe(403);
    expect(wrongOwner.json.error?.code).toBe("FORBIDDEN_OWNERSHIP");

    // Stale stateFingerprint blocked -> 409 PROPOSAL_STALE
    asUser("usr_maria");
    const staleFp = await callConfirm(plan.proposals[0]!.proposalId, {
      stateFingerprint: "wrong_fingerprint_value",
    });
    expect(staleFp.status).toBe(409);
    expect(staleFp.json.error?.code).toBe("PROPOSAL_STALE");

    // Explicit confirm with valid stateFingerprint -> joins event
    const confirm1 = await callConfirm(plan.proposals[0]!.proposalId, {
      stateFingerprint: plan.stateFingerprint,
    });
    expect(confirm1.status).toBe(200);
    const outcome1 = ConfirmProposalResponseSchema.parse(confirm1.json.data);
    expect(outcome1.action).toBe("join_event");
    expect(outcome1.idempotentReplay).toBe(false);
    if (outcome1.action === "join_event") {
      expect(outcome1.participation.eventId).toBe("evt_ceramica_01");
      expect(outcome1.participation.status).toBe("joined");
    }

    // Idempotent retry -> same outcome, idempotentReplay: true, no duplicate row
    const confirm2 = await callConfirm(plan.proposals[0]!.proposalId);
    expect(confirm2.status).toBe(200);
    const outcome2 = ConfirmProposalResponseSchema.parse(confirm2.json.data);
    expect(outcome2).toEqual({ ...outcome1, idempotentReplay: true });
  });

  it("Strategy 2 (discover_people): surfaces grounded multi-person proposals via 892d651 and enforces live discoverable revocation on confirm", async () => {
    const db = getDb();
    // Enable second discoverable person (Lucia in same/adjacent zone) and add shared interest for Carlo
    db.update(profiles)
      .set({ discoverable: true, neighborhood: "porta_venezia" })
      .where(eq(profiles.userId, "usr_lucia"))
      .run();
    db.insert(schema.interests)
      .values({ userId: "usr_carlo", tag: "lettura", updatedAt: new Date().toISOString() })
      .onConflictDoNothing()
      .run();

    asUser("usr_maria");
    const orgRes = await callOrganize({
      objective: {
        objectiveType: "discover_people",
        preferredDayGroup: "any",
        strictTimeConstraint: false,
        maxSelections: 2,
      },
    });
    expect(orgRes.status).toBe(200);
    const plan = OrganizationPlanDTOSchema.parse(orgRes.json.data);
    expect(plan.status).toBe("proposals_ready");
    expect(plan.decisionSource).toBe("deterministic_fallback");
    expect(plan.fallbackReasonCode).toBe("PROVIDER_UNCONFIGURED");
    expect(plan.proposals).toHaveLength(2);
    expect(
      plan.proposals.every((p) => p.proposalType === "discoverable_person"),
    ).toBe(true);

    const carloProposal = plan.proposals.find(
      (p) => p.proposalType === "discoverable_person" && p.person.userId === "usr_carlo",
    );
    const luciaProposal = plan.proposals.find(
      (p) => p.proposalType === "discoverable_person" && p.person.userId === "usr_lucia",
    );
    expect(carloProposal).toBeDefined();
    expect(luciaProposal).toBeDefined();

    // Revoke Carlo's discovery consent before confirmation -> 403 TARGET_NOT_DISCOVERABLE
    const relCountBefore = db.select().from(relationships).all().length;
    db.update(profiles)
      .set({ discoverable: false })
      .where(eq(profiles.userId, "usr_carlo"))
      .run();
    const revokedConfirm = await callConfirm(carloProposal!.proposalId, {
      stateFingerprint: plan.stateFingerprint,
    });
    expect(revokedConfirm.status).toBe(403);
    expect(revokedConfirm.json.error?.code).toBe("TARGET_NOT_DISCOVERABLE");
    expect(db.select().from(relationships).all()).toHaveLength(relCountBefore);

    // Confirm Lucia (still discoverable) -> creates pending connection request
    const luciaConfirm = await callConfirm(luciaProposal!.proposalId, {
      stateFingerprint: plan.stateFingerprint,
    });
    expect(luciaConfirm.status).toBe(200);
    const parsed = ConfirmProposalResponseSchema.parse(luciaConfirm.json.data);
    expect(parsed.action).toBe("request_connection");
    if (parsed.action === "request_connection") {
      expect(parsed.connectionRequest.targetUserId).toBe("usr_lucia");
      expect(parsed.connectionRequest.status).toBe("pending");
    }
  });

  it("Strategy 1 (organize_neighbors_activity): validates live consent on confirm, persists idempotently, and supports independent invitation acceptance", async () => {
    const db = getDb();
    const eventsBefore = db.select().from(events).all().length;

    asUser("usr_maria");
    const orgRes = await callOrganize({
      objective: {
        objectiveType: "organize_neighbors_activity",
        preferredDayGroup: "weekday",
        strictTimeConstraint: true,
        maxSelections: 1,
      },
      neighborConnectionIds: ["usr_anna", "usr_giuseppe"],
    });
    expect(orgRes.status).toBe(200);
    const plan = OrganizationPlanDTOSchema.parse(orgRes.json.data);
    expect(plan.status).toBe("proposals_ready");
    expect(plan.proposals).toHaveLength(1);
    expect(plan.proposals[0]?.proposalType).toBe("neighbor_activity_draft");
    // Zero events created prior to confirmation
    expect(db.select().from(events).all()).toHaveLength(eventsBefore);

    const draftProposalId = plan.proposals[0]!.proposalId;

    // Revoke Giuseppe's availability consent -> confirm blocked with 409 PROPOSAL_STALE
    db.update(profiles)
      .set({ allowGroupPlanningAvailability: false })
      .where(eq(profiles.userId, "usr_giuseppe"))
      .run();
    const staleConfirm = await callConfirm(draftProposalId, {
      stateFingerprint: plan.stateFingerprint,
    });
    expect(staleConfirm.status).toBe(409);
    expect(staleConfirm.json.error?.code).toBe("PROPOSAL_STALE");
    expect(db.select().from(events).all()).toHaveLength(eventsBefore);

    // Restore consent -> confirm creates event (participantCount = 1) + pending invitations
    db.update(profiles)
      .set({ allowGroupPlanningAvailability: true })
      .where(eq(profiles.userId, "usr_giuseppe"))
      .run();
    const okConfirm = await callConfirm(draftProposalId, {
      stateFingerprint: plan.stateFingerprint,
    });
    expect(okConfirm.status).toBe(200);
    const outcome = ConfirmProposalResponseSchema.parse(okConfirm.json.data);
    expect(outcome.action).toBe("create_and_invite_event");
    expect(outcome.idempotentReplay).toBe(false);
    expect(db.select().from(events).all()).toHaveLength(eventsBefore + 1);

    // Retry confirm -> idempotentReplay: true, zero duplicate events
    const retryConfirm = await callConfirm(draftProposalId, {
      stateFingerprint: plan.stateFingerprint,
    });
    expect(retryConfirm.status).toBe(200);
    expect(ConfirmProposalResponseSchema.parse(retryConfirm.json.data)).toEqual({
      ...outcome,
      idempotentReplay: true,
    });
    expect(db.select().from(events).all()).toHaveLength(eventsBefore + 1);

    if (outcome.action !== "create_and_invite_event") {
      throw new Error("Expected create_and_invite_event");
    }
    expect(outcome.createdEvent.event.participantCount).toBe(1);
    expect(outcome.invitations.every((inv) => inv.status === "pending")).toBe(true);

    // Invitee independently accepts pending invitation -> participantCount becomes 2
    const giuseppeInvite = outcome.invitations.find(
      (inv) => inv.inviteeId === "usr_giuseppe",
    );
    expect(giuseppeInvite).toBeDefined();
    const accepted = respondInvitation("usr_giuseppe", giuseppeInvite!.id, "accept");
    expect(accepted.status).toBe("accepted");
    expect(accepted.participantCount).toBe(2);
  });
});
