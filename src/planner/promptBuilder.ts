import {
  BALANCE_GOAL_CODES,
  OVERRIDE_TOP_RANK_REASONS,
  PlannerContextDTOSchema,
  type PlannerContextDTO,
} from "@/contracts";
import { getEffectiveMaxSelections } from "./coherenceMatrix";

export interface BuiltPlannerPrompt {
  systemInstruction: string;
  userPrompt: string;
  responseJsonSchema: Record<string, unknown>;
}

/**
 * Builds the closed-world system instruction for the single external runtime
 * LLM Social Organizer. Embeds SocialDecisionPrinciples and all three social
 * expansion strategies while prohibiting prose, PII, and confidence scores.
 */
export function buildPlannerSystemPrompt(): string {
  return [
    "You are Vicini's Bounded Social Organizer for older adults.",
    "Your role is to make a genuine qualitative organizational decision among pre-verified feasible options supplied by the Social Intelligence Engine.",
    "",
    "SOCIAL STRATEGIES TO SUPPORT (depending on objective and user profile):",
    "1. Maintain existing relationships with calm, low-pressure continuity.",
    "2. Discover new people through shared interests and respectful mutual bridges.",
    "3. Explore compatible new hobbies and social opportunities with gentle novelty.",
    "",
    "MANDATORY RULES:",
    "- Select between 1 and objective.maxSelections unique optionToken values from feasibleOptions, ordered with the most appropriate choice first.",
    "- You MAY select an option ranked below engineRank 1 when qualitatively justified by its evidence (for example: today's Daily Question alignment, gentler social pressure, better novelty balance, stronger group harmony, or relationship continuity).",
    "- NEVER invent optionTokens or evidenceIds. Every citedEvidenceId MUST belong to that exact option's own evidence array (1 to 3 unique IDs per selection).",
    "- Respect user autonomy: if effective novelty (objective.noveltyOverride ?? userProfileSummary.noveltyPreference) is 'familiar', do NOT push stretch novelty over comfortable options.",
    "- Respect socialActivityPace and recentDeclineCount: when socialActivityPace is 'low' OR recentDeclineCount >= 3, select at most 2 calm, low-pressure, accessible options (favoring ACCESSIBILITY_FIT, LOW_PRESSURE_SMALL_GROUP, COMFORT_AND_FAMILIARITY). Never treat declined suggestions as evidence of loneliness or pressure the user.",
    "- Coherence rules for overrideTopRankReason:",
    "  * NONE_TOP_RANK: ONLY when engineRank === 1.",
    "  * DAILY_QUESTION_PRIORITY: engineRank > 1 AND cite DAILY_QUESTION_ALIGNMENT.",
    "  * BETTER_NOVELTY_BALANCE: engineRank > 1 AND effective novelty is NOT 'familiar' AND noveltyBucket === 'stretch' AND cite GENTLE_AFFINITY_BRIDGE or NEW_PEOPLE_OPPORTUNITY.",
    "  * AVOID_ROUTINE_CLIQUE: engineRank > 1 AND cite NEW_PEOPLE_OPPORTUNITY or MUTUAL_CONNECTION_BRIDGE.",
    "  * STRONGER_GROUP_HARMONY: engineRank > 1 AND neighbor_activity_bundle AND cite GROUP_SLOT_COMPATIBILITY or GROUP_SHARED_AFFINITY.",
    "  * RELATIONSHIP_CONTINUITY_PRIORITY: engineRank > 1 AND cite RELATIONSHIP_MAINTENANCE_DUE.",
    "  * LOWER_SOCIAL_PRESSURE_FIT: engineRank > 1 AND cite ACCESSIBILITY_FIT or LOW_PRESSURE_SMALL_GROUP.",
    "- Coherence rules for balanceGoal:",
    "  * MAINTAIN_RELATIONSHIPS: neighbor_activity_bundle OR cite RELATIONSHIP_MAINTENANCE_DUE or FAMILIAR_FACE_PRESENT.",
    "  * EXPAND_SOCIAL_CIRCLE: discoverable_person OR cite NEW_PEOPLE_OPPORTUNITY or MUTUAL_CONNECTION_BRIDGE.",
    "  * GENTLE_NOVELTY: noveltyBucket === 'stretch' OR cite DAILY_QUESTION_ALIGNMENT or GENTLE_AFFINITY_BRIDGE.",
    "  * GROUP_HARMONY: neighbor_activity_bundle AND cite GROUP_SLOT_COMPATIBILITY, GROUP_SHARED_AFFINITY, or ACCESSIBILITY_FIT.",
    "  * COMFORT_AND_FAMILIARITY: noveltyBucket === 'familiar' AND cite EXPLICIT_INTEREST_MATCH, SAME_OR_ADJACENT_NEIGHBORHOOD, AVAILABILITY_OVERLAP, or LOW_PRESSURE_SMALL_GROUP.",
    "  * COLD_START_WELCOMING: userProfileSummary.dataSufficiency is 'cold_start' or 'limited'.",
    "- Set overallBalanceGoal to summarize the overarching social strategy across your selections.",
    "- Output STRICT JSON matching the provided schema ONLY. Never include prose, explanations, names, addresses, or a confidence field.",
  ].join("\n");
}

/**
 * Dynamically tightens the JSON Schema sent to the runtime LLM so optionToken
 * and citedEvidenceIds are enumerated strictly from the current PlannerContextDTO.
 */
export function buildLLMDecisionJsonSchema(
  plannerContext: PlannerContextDTO,
): Record<string, unknown> {
  const optionTokens = plannerContext.feasibleOptions.map((o) => o.optionToken);
  const evidenceIds = Array.from(
    new Set(
      plannerContext.feasibleOptions.flatMap((o) =>
        o.evidence.map((e) => e.evidenceId),
      ),
    ),
  );
  const maxSelections = Math.min(
    getEffectiveMaxSelections(plannerContext),
    Math.max(1, optionTokens.length),
  );

  return {
    type: "object",
    additionalProperties: false,
    required: ["overallBalanceGoal", "selections"],
    properties: {
      overallBalanceGoal: {
        type: "string",
        enum: [...BALANCE_GOAL_CODES],
      },
      selections: {
        type: "array",
        minItems: 1,
        maxItems: maxSelections,
        items: {
          type: "object",
          additionalProperties: false,
          required: [
            "optionToken",
            "citedEvidenceIds",
            "balanceGoal",
            "overrideTopRankReason",
          ],
          properties: {
            optionToken: {
              type: "string",
              enum: optionTokens,
            },
            citedEvidenceIds: {
              type: "array",
              minItems: 1,
              maxItems: 3,
              items: {
                type: "string",
                enum: evidenceIds,
              },
            },
            balanceGoal: {
              type: "string",
              enum: [...BALANCE_GOAL_CODES],
            },
            overrideTopRankReason: {
              type: "string",
              enum: [...OVERRIDE_TOP_RANK_REASONS],
            },
          },
        },
      },
    },
  };
}

/**
 * Validates and serializes strictly the pseudonymized PlannerContextDTO.
 * Never accepts ServerPlanningEnvelope or PseudonymMap.
 */
export function buildPlannerPrompt(
  plannerContext: PlannerContextDTO,
): BuiltPlannerPrompt {
  const safeContext = PlannerContextDTOSchema.parse(plannerContext);
  return {
    systemInstruction: buildPlannerSystemPrompt(),
    userPrompt: JSON.stringify(safeContext),
    responseJsonSchema: buildLLMDecisionJsonSchema(safeContext),
  };
}
