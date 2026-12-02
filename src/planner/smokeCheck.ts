import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import {
  OrganizationPlanDTOSchema,
  PersistableProposalRecordSchema,
  SYNTHETIC_EVENT_SUMMARY_CERAMICS,
  SYNTHETIC_EVENT_SUMMARY_WALK,
  SYNTHETIC_NEIGHBOR_HYDRATION_TARGET,
  SYNTHETIC_PLANNER_CONTEXT,
  SYNTHETIC_SERVER_PLANNING_ENVELOPE,
  type ServerPlanningEnvelope,
} from "@/contracts";
import {
  GeminiOrganizerClient,
  listAvailableGeminiModels,
  normalizeGeminiModelId,
  normalizeGeminiThinkingLevel,
  selectRecommendedFlashModel,
} from "./llmClient";
import { organizeFromEnvelope } from "./organizer";

function loadDotEnvLocal(envPath = resolve(process.cwd(), ".env.local")): void {
  if (!existsSync(envPath)) return;
  const content = readFileSync(envPath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIndex = line.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env) || !process.env[key]) {
      process.env[key] = value;
    }
  }
}

function buildSyntheticHobbyExplorationEnvelope(): ServerPlanningEnvelope {
  return {
    ...SYNTHETIC_SERVER_PLANNING_ENVELOPE,
    envelopeId: "ctx_smoke_hobbies_01",
    plannerContext: {
      ...SYNTHETIC_PLANNER_CONTEXT,
      contextId: "ctx_smoke_hobbies_01",
      objective: {
        ...SYNTHETIC_PLANNER_CONTEXT.objective,
        objectiveType: "discover_activities",
        socialGoal: "explore_hobbies",
      },
    },
  };
}

function buildSyntheticExpandSocialCircleEnvelope(): ServerPlanningEnvelope {
  return {
    envelopeId: "ctx_smoke_expand_events_01",
    sessionUserId: "usr_maria",
    createdAt: "2026-12-02T10:00:00Z",
    expiresAt: "2026-12-02T10:15:00Z",
    stateFingerprint: "fp_smoke_expand_events_01",
    plannerContext: {
      contextId: "ctx_smoke_expand_events_01",
      objective: {
        objectiveType: "discover_activities",
        socialGoal: "meet_new_people_via_events",
        preferredDayGroup: "any",
        strictTimeConstraint: false,
        maxSelections: 2,
      },
      principles: SYNTHETIC_PLANNER_CONTEXT.principles,
      userProfileSummary: SYNTHETIC_PLANNER_CONTEXT.userProfileSummary,
      feasibleOptions: [
        {
          optionToken: "opt_1",
          optionType: "existing_event",
          categoryTag: "passeggiate",
          noveltyBucket: "familiar",
          engineScore: 0.86,
          engineRank: 1,
          timeWindowCode: "weekday_morning",
          zoneProximity: "same_zone",
          optionSignals: {
            spotsRemaining: 4,
            maxParticipants: 8,
            totalJoinedCount: 4,
            newPeopleCount: 1,
            familiarConnectionsCount: 2,
            accessibilityTags: ["senza_barriere", "ritmo_calmo"],
            hasDailyQuestionMatch: false,
          },
          evidence: [
            {
              evidenceId: "ev_01",
              factCode: "EXPLICIT_INTEREST_MATCH",
              factDetail: { interestTag: "passeggiate" },
            },
            {
              evidenceId: "ev_02",
              factCode: "FAMILIAR_FACE_PRESENT",
              factDetail: { familiarConnectionsCount: 2 },
            },
            {
              evidenceId: "ev_03",
              factCode: "NEW_PEOPLE_OPPORTUNITY",
              factDetail: { newPeopleCount: 1 },
            },
          ],
        },
        {
          optionToken: "opt_2",
          optionType: "existing_event",
          categoryTag: "laboratorio_creativo",
          noveltyBucket: "stretch",
          engineScore: 0.81,
          engineRank: 2,
          timeWindowCode: "weekday_afternoon",
          zoneProximity: "adjacent_zone",
          optionSignals: {
            spotsRemaining: 3,
            maxParticipants: 8,
            totalJoinedCount: 5,
            newPeopleCount: 4,
            familiarConnectionsCount: 0,
            accessibilityTags: [
              "senza_barriere",
              "posti_a_sedere",
              "piccolo_gruppo",
            ],
            hasDailyQuestionMatch: false,
          },
          evidence: [
            {
              evidenceId: "ev_04",
              factCode: "NEW_PEOPLE_OPPORTUNITY",
              factDetail: { newPeopleCount: 4 },
            },
            {
              evidenceId: "ev_05",
              factCode: "LOW_PRESSURE_SMALL_GROUP",
              factDetail: { maxParticipants: 8 },
            },
            {
              evidenceId: "ev_06",
              factCode: "MUTUAL_CONNECTION_BRIDGE",
              factDetail: { mutualConnectionsCount: 2 },
            },
          ],
        },
      ],
    },
    pseudonymMap: {
      opt_1: {
        targetType: "existing_event",
        eventId: SYNTHETIC_EVENT_SUMMARY_WALK.id,
        event: SYNTHETIC_EVENT_SUMMARY_WALK,
      },
      opt_2: {
        targetType: "existing_event",
        eventId: SYNTHETIC_EVENT_SUMMARY_CERAMICS.id,
        event: SYNTHETIC_EVENT_SUMMARY_CERAMICS,
      },
    },
  };
}

function buildSyntheticMaintainRelationshipsEnvelope(): ServerPlanningEnvelope {
  return {
    envelopeId: "ctx_smoke_neighbors_01",
    sessionUserId: "usr_maria",
    createdAt: "2026-12-02T10:05:00Z",
    expiresAt: "2026-12-02T10:20:00Z",
    stateFingerprint: "fp_smoke_neighbors_01",
    plannerContext: {
      contextId: "ctx_smoke_neighbors_01",
      objective: {
        objectiveType: "maintain_relationships",
        preferredDayGroup: "weekday",
        strictTimeConstraint: false,
        maxSelections: 1,
      },
      principles: SYNTHETIC_PLANNER_CONTEXT.principles,
      userProfileSummary: SYNTHETIC_PLANNER_CONTEXT.userProfileSummary,
      feasibleOptions: [
        {
          optionToken: "opt_1",
          optionType: "neighbor_activity_bundle",
          categoryTag: "caffe_chiacchiere",
          noveltyBucket: "familiar",
          engineScore: 0.88,
          engineRank: 1,
          timeWindowCode: "weekday_morning",
          zoneProximity: "same_zone",
          optionSignals: {
            invitedCount: 2,
            totalGroupSize: 3,
            confirmedSlotCompatibleCount: 2,
            unknownAvailabilityCount: 1,
            consentedInterestCount: 2,
            sharedInterestTags: ["caffe_chiacchiere"],
            accessibilityTags: [
              "senza_barriere",
              "posti_a_sedere",
              "piccolo_gruppo",
            ],
            createsNewEvent: true,
            hasQuietConnectionIncluded: true,
          },
          evidence: [
            {
              evidenceId: "ev_07",
              factCode: "GROUP_SLOT_COMPATIBILITY",
              factDetail: {
                confirmedCompatibleCount: 2,
                unknownAvailabilityCount: 1,
                totalGroupSize: 3,
                timeWindowCode: "weekday_morning",
              },
            },
            {
              evidenceId: "ev_08",
              factCode: "GROUP_SHARED_AFFINITY",
              factDetail: {
                sharedInterestTag: "caffe_chiacchiere",
                consentedMemberCount: 2,
              },
            },
            {
              evidenceId: "ev_09",
              factCode: "RELATIONSHIP_MAINTENANCE_DUE",
              factDetail: { daysBucket: "over_21_days" },
            },
          ],
        },
        {
          optionToken: "opt_2",
          optionType: "neighbor_activity_bundle",
          categoryTag: "passeggiate",
          noveltyBucket: "familiar",
          engineScore: 0.84,
          engineRank: 2,
          timeWindowCode: "weekend_morning",
          zoneProximity: "same_zone",
          optionSignals: {
            invitedCount: 2,
            totalGroupSize: 3,
            confirmedSlotCompatibleCount: 3,
            unknownAvailabilityCount: 0,
            consentedInterestCount: 2,
            sharedInterestTags: ["passeggiate"],
            accessibilityTags: [
              "senza_barriere",
              "ritmo_calmo",
              "piccolo_gruppo",
            ],
            createsNewEvent: true,
            hasQuietConnectionIncluded: false,
          },
          evidence: [
            {
              evidenceId: "ev_10",
              factCode: "GROUP_SLOT_COMPATIBILITY",
              factDetail: {
                confirmedCompatibleCount: 3,
                unknownAvailabilityCount: 0,
                totalGroupSize: 3,
                timeWindowCode: "weekend_morning",
              },
            },
            {
              evidenceId: "ev_11",
              factCode: "ACCESSIBILITY_FIT",
              factDetail: { accessibilityTag: "senza_barriere" },
            },
            {
              evidenceId: "ev_12",
              factCode: "RELATIONSHIP_MAINTENANCE_DUE",
              factDetail: { daysBucket: "over_45_days" },
            },
          ],
        },
      ],
    },
    pseudonymMap: {
      opt_1: SYNTHETIC_NEIGHBOR_HYDRATION_TARGET,
      opt_2:
        SYNTHETIC_NEIGHBOR_HYDRATION_TARGET.targetType ===
        "neighbor_activity_draft"
          ? {
              ...SYNTHETIC_NEIGHBOR_HYDRATION_TARGET,
              draftId: "draft_neighbor_02",
              timeWindowCode: "weekend_morning",
            }
          : SYNTHETIC_NEIGHBOR_HYDRATION_TARGET,
    },
  };
}

async function verifyFallbackOnApiFailure(): Promise<void> {
  const failingClient = new GeminiOrganizerClient({
    apiKey: "synthetic-failure-probe",
    model: "synthetic-probe-model",
    maxRateLimitRetries: 0,
    fetchImpl: async () =>
      new Response("Rate limit exceeded", {
        status: 429,
        headers: { "Retry-After": "10" },
      }),
  });

  const fallbackRes = await organizeFromEnvelope(
    SYNTHETIC_SERVER_PLANNING_ENVELOPE,
    {
      llmClient: failingClient,
      proposalIdFactory: (i) => `prop_fallback_${i + 1}`,
    },
  );

  OrganizationPlanDTOSchema.parse(fallbackRes.plan);
  for (const rec of fallbackRes.persistableRecords) {
    PersistableProposalRecordSchema.parse(rec);
  }

  if (
    fallbackRes.plan.decisionSource !== "deterministic_fallback" ||
    fallbackRes.plan.fallbackReasonCode !== "PROVIDER_ERROR" ||
    !fallbackRes.diagnostics.rateLimited
  ) {
    throw new Error("Fallback verification on simulated HTTP 429 failed.");
  }

  console.log(
    `[PASS] Fallback on API failure (HTTP 429): decisionSource=${fallbackRes.plan.decisionSource}, fallbackReasonCode=${fallbackRes.plan.fallbackReasonCode}, proposals=${fallbackRes.plan.proposals.length}`,
  );
}

async function main(): Promise<void> {
  loadDotEnvLocal();

  // Always verify fallback resilience first (zero external call)
  await verifyFallbackOnApiFailure();

  const hasExplicitProvider = Object.prototype.hasOwnProperty.call(
    process.env,
    "VICINI_LLM_PROVIDER",
  );
  const configuredProvider = process.env.VICINI_LLM_PROVIDER?.trim().toLowerCase();
  if (hasExplicitProvider && configuredProvider !== "gemini") {
    console.log(
      `[SKIP] VICINI_LLM_PROVIDER is '${configuredProvider || ""}' (Gemini live smoke check disabled).`,
    );
    process.exitCode = 2;
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    console.log(
      "[SKIP] GEMINI_API_KEY is not configured in .env.local or shell environment.",
    );
    console.log(
      "       Insert GEMINI_API_KEY=<your-key> into .env.local and re-run `npx tsx src/planner/smokeCheck.ts`.",
    );
    process.exitCode = 2;
    return;
  }

  // 1. Verify API authentication & discover available models
  const modelsResult = await listAvailableGeminiModels({
    apiKey,
    timeoutMs: 8000,
  });

  if (!modelsResult.ok) {
    console.error(
      `[FAIL] Model discovery failed: ${modelsResult.reasonCode} — ${modelsResult.detail}`,
    );
    process.exitCode = 1;
    return;
  }

  const flashModels = modelsResult.models.filter(
    (m) =>
      m.id.toLowerCase().includes("flash") &&
      m.supportedGenerationMethods.includes("generateContent"),
  );
  console.log(
    `[PASS] API authentication succeeded. Total models=${modelsResult.models.length}, Flash generateContent models=${flashModels.length}`,
  );
  console.log(
    `       Available Flash models: ${flashModels.map((m) => m.id).join(", ") || "(none)"}`,
  );

  const configuredModel =
    normalizeGeminiModelId(process.env.VICINI_LLM_MODEL) ??
    normalizeGeminiModelId(process.env.LLM_MODEL);
  let activeModelId = configuredModel;

  if (activeModelId) {
    const found = modelsResult.models.find(
      (m) =>
        m.id === activeModelId &&
        m.supportedGenerationMethods.includes("generateContent"),
    );
    if (!found) {
      const recommended = selectRecommendedFlashModel(modelsResult.models);
      console.error(
        `[FAIL] Configured LLM_MODEL='${activeModelId}' is not available for generateContent with this API key.`,
      );
      if (recommended) {
        console.error(
          `       Recommended available Flash model: ${recommended.id}`,
        );
      }
      process.exitCode = 1;
      return;
    }
    console.log(`[PASS] Configured LLM_MODEL verified available: ${activeModelId}`);
  } else {
    const recommended = selectRecommendedFlashModel(modelsResult.models);
    if (!recommended) {
      console.error(
        "[FAIL] No eligible Flash-class generateContent model found for this API key.",
      );
      process.exitCode = 1;
      return;
    }
    activeModelId = recommended.id;
    console.log(
      `[INFO] LLM_MODEL not set; auto-selected verified Flash model for smoke test: ${activeModelId}`,
    );
    console.log(
      `       Set LLM_MODEL=${activeModelId} in .env.local to lock this verified model.`,
    );
  }

  // 2. Live structured output smoke tests across all 3 social strategies (synthetic data ONLY)
  const configuredThinkingLevel =
    normalizeGeminiThinkingLevel(process.env.VICINI_LLM_THINKING_LEVEL) ??
    normalizeGeminiThinkingLevel(process.env.LLM_THINKING_LEVEL);
  const client = new GeminiOrganizerClient({
    apiKey,
    model: activeModelId,
    thinkingLevel: configuredThinkingLevel,
    timeoutMs: 5000,
  });

  const scenarios: Array<{ label: string; envelope: ServerPlanningEnvelope }> = [
    {
      label: "Strategy 3 — Explore compatible new hobbies (discover_activities + explore_hobbies)",
      envelope: buildSyntheticHobbyExplorationEnvelope(),
    },
    {
      label: "Strategy 2 — Expand social circles via events (discover_activities + meet_new_people_via_events)",
      envelope: buildSyntheticExpandSocialCircleEnvelope(),
    },
    {
      label: "Strategy 1 — Maintain existing relationships via shared activities (maintain_relationships)",
      envelope: buildSyntheticMaintainRelationshipsEnvelope(),
    },
  ];

  let allPassed = true;
  for (const scenario of scenarios) {
    const started = Date.now();
    const result = await organizeFromEnvelope(scenario.envelope, {
      llmClient: client,
      proposalIdFactory: (i) => `prop_smoke_${i + 1}`,
    });
    const latencyMs = Date.now() - started;

    OrganizationPlanDTOSchema.parse(result.plan);
    for (const rec of result.persistableRecords) {
      PersistableProposalRecordSchema.parse(rec);
    }

    const allEventCentered = result.plan.proposals.every(
      (p) =>
        p.proposalType === "existing_event" ||
        p.proposalType === "neighbor_activity_draft",
    );
    if (!allEventCentered) {
      allPassed = false;
      console.error(
        `[FAIL] ${scenario.label} emitted a non-event proposal!`,
      );
      continue;
    }

    if (result.plan.decisionSource !== "llm_organizer") {
      allPassed = false;
      console.error(
        `[FAIL] ${scenario.label} fell back to ${result.plan.decisionSource} (${result.plan.fallbackReasonCode}) in ${latencyMs}ms`,
      );
      if (result.diagnostics.providerDetail) {
        console.error(`       Provider detail: ${result.diagnostics.providerDetail}`);
      }
      if (result.diagnostics.validationFailures.length > 0) {
        console.error(
          `       Validation failures: ${JSON.stringify(result.diagnostics.validationFailures)}`,
        );
      }
      continue;
    }

    const summary = result.plan.proposals
      .map(
        (p) =>
          `rank#${p.engineRank}(${p.balanceGoal}/${p.overrideTopRankReason}, evidence=${p.citedEvidenceIds.join(",")})`,
      )
      .join(" | ");
    console.log(
      `[PASS] ${scenario.label} (${latencyMs}ms): decisionSource=llm_organizer, proposals=[${summary}]`,
    );
  }

  if (!allPassed) {
    process.exitCode = 1;
  }
}

const isEntrypoint =
  Boolean(process.argv[1]) &&
  pathToFileURL(resolve(process.argv[1]!)).href === import.meta.url;

if (isEntrypoint) {
  main().catch((error) => {
    console.error(
      "[FAIL] Unexpected smoke check error:",
      error instanceof Error ? error.message : "unknown error",
    );
    process.exitCode = 1;
  });
}

export { main as runPlannerSmokeCheck };
