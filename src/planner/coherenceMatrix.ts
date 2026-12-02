import type {
  CandidateOption,
  EvidenceFactCode,
  EvidenceItemDTO,
  LLMDecisionDTO,
  LLMDecisionSelection,
  PlannerContextDTO,
} from "@/contracts";

export interface CoherenceCheckResult {
  valid: boolean;
  code?: string;
  message?: string;
}

export function getEffectiveNoveltyPreference(
  plannerContext: PlannerContextDTO,
): PlannerContextDTO["userProfileSummary"]["noveltyPreference"] {
  return (
    plannerContext.objective.noveltyOverride ??
    plannerContext.userProfileSummary.noveltyPreference
  );
}

export function isSocialExpansionObjective(
  plannerContext: PlannerContextDTO,
): boolean {
  return (
    plannerContext.objective.objectiveType === "meet_new_people_via_activity" ||
    (plannerContext.objective.objectiveType === "discover_activities" &&
      plannerContext.objective.socialGoal === "meet_new_people_via_events")
  );
}

export function isHobbyExplorationObjective(
  plannerContext: PlannerContextDTO,
): boolean {
  return (
    plannerContext.objective.objectiveType === "discover_activities" &&
    plannerContext.objective.socialGoal === "explore_hobbies"
  );
}

export function getEffectiveMaxSelections(
  plannerContext: PlannerContextDTO,
): number {
  const isLowPressure =
    plannerContext.userProfileSummary.socialActivityPace === "low" ||
    plannerContext.userProfileSummary.recentDeclineCount >= 3;
  return isLowPressure
    ? Math.min(plannerContext.objective.maxSelections, 2)
    : plannerContext.objective.maxSelections;
}

function hasFact(
  citedItems: readonly EvidenceItemDTO[],
  ...codes: EvidenceFactCode[]
): boolean {
  return citedItems.some((item) => codes.includes(item.factCode));
}

/**
 * Layer 4 Rationale-to-Evidence Coherence Matrix — §4.1 (`overrideTopRankReason`).
 */
export function checkOverrideTopRankCoherence(
  selection: LLMDecisionSelection,
  option: CandidateOption,
  citedItems: readonly EvidenceItemDTO[],
  plannerContext: PlannerContextDTO,
): CoherenceCheckResult {
  const reason = selection.overrideTopRankReason;

  if (reason === "NONE_TOP_RANK") {
    if (option.engineRank !== 1) {
      return {
        valid: false,
        code: "OVERRIDE_REASON_RANK_MISMATCH",
        message: `NONE_TOP_RANK requires engineRank === 1 (got ${option.engineRank}).`,
      };
    }
    return { valid: true };
  }

  if (option.engineRank <= 1) {
    return {
      valid: false,
      code: "OVERRIDE_REASON_ON_TOP_RANK",
      message: `${reason} requires engineRank > 1 (got ${option.engineRank}).`,
    };
  }

  const effectiveNovelty = getEffectiveNoveltyPreference(plannerContext);
  const hasFamiliarAlternative = plannerContext.feasibleOptions.some(
    (opt) => opt.noveltyBucket === "familiar",
  );
  if (
    effectiveNovelty === "familiar" &&
    option.noveltyBucket === "stretch" &&
    hasFamiliarAlternative
  ) {
    return {
      valid: false,
      code: "OVERRIDE_VIOLATES_FAMILIAR_AUTONOMY",
      message:
        "Overriding to a stretch option is not permitted when effective novelty preference is 'familiar' and familiar alternatives exist.",
    };
  }

  switch (reason) {
    case "DAILY_QUESTION_PRIORITY":
      return hasFact(citedItems, "DAILY_QUESTION_ALIGNMENT")
        ? { valid: true }
        : {
            valid: false,
            code: "OVERRIDE_MISSING_DAILY_QUESTION_EVIDENCE",
            message:
              "DAILY_QUESTION_PRIORITY requires citing DAILY_QUESTION_ALIGNMENT.",
          };

    case "BETTER_NOVELTY_BALANCE": {
      const effectiveNovelty =
        plannerContext.objective.noveltyOverride ??
        plannerContext.userProfileSummary.noveltyPreference;
      if (effectiveNovelty === "familiar") {
        return {
          valid: false,
          code: "OVERRIDE_VIOLATES_FAMILIAR_AUTONOMY",
          message:
            "BETTER_NOVELTY_BALANCE is not permitted when effective novelty preference is 'familiar'.",
        };
      }
      if (
        option.noveltyBucket !== "stretch" ||
        !hasFact(
          citedItems,
          "GENTLE_AFFINITY_BRIDGE",
          "NEW_PEOPLE_OPPORTUNITY",
        )
      ) {
        return {
          valid: false,
          code: "OVERRIDE_MISSING_NOVELTY_EVIDENCE",
          message:
            "BETTER_NOVELTY_BALANCE requires stretch bucket and GENTLE_AFFINITY_BRIDGE or NEW_PEOPLE_OPPORTUNITY.",
        };
      }
      return { valid: true };
    }

    case "AVOID_ROUTINE_CLIQUE":
      return hasFact(
        citedItems,
        "NEW_PEOPLE_OPPORTUNITY",
        "MUTUAL_CONNECTION_BRIDGE",
      )
        ? { valid: true }
        : {
            valid: false,
            code: "OVERRIDE_MISSING_CLIQUE_BREAKER_EVIDENCE",
            message:
              "AVOID_ROUTINE_CLIQUE requires NEW_PEOPLE_OPPORTUNITY or MUTUAL_CONNECTION_BRIDGE.",
          };

    case "STRONGER_GROUP_HARMONY":
      return option.optionType === "neighbor_activity_bundle" &&
        hasFact(citedItems, "GROUP_SLOT_COMPATIBILITY", "GROUP_SHARED_AFFINITY")
        ? { valid: true }
        : {
            valid: false,
            code: "OVERRIDE_MISSING_GROUP_HARMONY_EVIDENCE",
            message:
              "STRONGER_GROUP_HARMONY requires neighbor_activity_bundle and GROUP_SLOT_COMPATIBILITY or GROUP_SHARED_AFFINITY.",
          };

    case "RELATIONSHIP_CONTINUITY_PRIORITY":
      return hasFact(citedItems, "RELATIONSHIP_MAINTENANCE_DUE")
        ? { valid: true }
        : {
            valid: false,
            code: "OVERRIDE_MISSING_RELATIONSHIP_EVIDENCE",
            message:
              "RELATIONSHIP_CONTINUITY_PRIORITY requires RELATIONSHIP_MAINTENANCE_DUE.",
          };

    case "LOWER_SOCIAL_PRESSURE_FIT":
      return hasFact(citedItems, "ACCESSIBILITY_FIT", "LOW_PRESSURE_SMALL_GROUP")
        ? { valid: true }
        : {
            valid: false,
            code: "OVERRIDE_MISSING_LOW_PRESSURE_EVIDENCE",
            message:
              "LOWER_SOCIAL_PRESSURE_FIT requires ACCESSIBILITY_FIT or LOW_PRESSURE_SMALL_GROUP.",
          };
  }
}

/**
 * Layer 4 Rationale-to-Evidence Coherence Matrix — §4.2 (`balanceGoal`).
 */
export function checkBalanceGoalCoherence(
  selection: LLMDecisionSelection,
  option: CandidateOption,
  citedItems: readonly EvidenceItemDTO[],
  plannerContext: PlannerContextDTO,
): CoherenceCheckResult {
  switch (selection.balanceGoal) {
    case "MAINTAIN_RELATIONSHIPS":
      return option.optionType === "neighbor_activity_bundle" ||
        hasFact(
          citedItems,
          "RELATIONSHIP_MAINTENANCE_DUE",
          "FAMILIAR_FACE_PRESENT",
        )
        ? { valid: true }
        : {
            valid: false,
            code: "BALANCE_GOAL_UNSUPPORTED_MAINTAIN",
            message:
              "MAINTAIN_RELATIONSHIPS requires neighbor_activity_bundle, RELATIONSHIP_MAINTENANCE_DUE, or FAMILIAR_FACE_PRESENT.",
          };

    case "EXPAND_SOCIAL_CIRCLE":
      return option.optionType === "existing_event" &&
        hasFact(
          citedItems,
          "NEW_PEOPLE_OPPORTUNITY",
          "MUTUAL_CONNECTION_BRIDGE",
        )
        ? { valid: true }
        : {
            valid: false,
            code: "BALANCE_GOAL_UNSUPPORTED_EXPAND",
            message:
              "EXPAND_SOCIAL_CIRCLE requires an existing_event citing NEW_PEOPLE_OPPORTUNITY or MUTUAL_CONNECTION_BRIDGE.",
          };

    case "GENTLE_NOVELTY": {
      const effectiveNovelty = getEffectiveNoveltyPreference(plannerContext);
      if (effectiveNovelty === "familiar" && option.noveltyBucket === "stretch") {
        return {
          valid: false,
          code: "BALANCE_GOAL_VIOLATES_FAMILIAR_AUTONOMY",
          message:
            "GENTLE_NOVELTY on a stretch option is not permitted when effective novelty preference is 'familiar'.",
        };
      }
      return option.noveltyBucket === "stretch" ||
        hasFact(
          citedItems,
          "DAILY_QUESTION_ALIGNMENT",
          "GENTLE_AFFINITY_BRIDGE",
        )
        ? { valid: true }
        : {
            valid: false,
            code: "BALANCE_GOAL_UNSUPPORTED_NOVELTY",
            message:
              "GENTLE_NOVELTY requires stretch bucket, DAILY_QUESTION_ALIGNMENT, or GENTLE_AFFINITY_BRIDGE.",
          };
    }

    case "GROUP_HARMONY":
      return option.optionType === "neighbor_activity_bundle" &&
        hasFact(
          citedItems,
          "GROUP_SLOT_COMPATIBILITY",
          "GROUP_SHARED_AFFINITY",
          "ACCESSIBILITY_FIT",
        )
        ? { valid: true }
        : {
            valid: false,
            code: "BALANCE_GOAL_UNSUPPORTED_GROUP_HARMONY",
            message:
              "GROUP_HARMONY requires neighbor_activity_bundle with GROUP_SLOT_COMPATIBILITY, GROUP_SHARED_AFFINITY, or ACCESSIBILITY_FIT.",
          };

    case "COMFORT_AND_FAMILIARITY":
      return option.noveltyBucket === "familiar" &&
        hasFact(
          citedItems,
          "EXPLICIT_INTEREST_MATCH",
          "SAME_OR_ADJACENT_NEIGHBORHOOD",
          "AVAILABILITY_OVERLAP",
          "LOW_PRESSURE_SMALL_GROUP",
        )
        ? { valid: true }
        : {
            valid: false,
            code: "BALANCE_GOAL_UNSUPPORTED_COMFORT",
            message:
              "COMFORT_AND_FAMILIARITY requires familiar bucket with EXPLICIT_INTEREST_MATCH, SAME_OR_ADJACENT_NEIGHBORHOOD, AVAILABILITY_OVERLAP, or LOW_PRESSURE_SMALL_GROUP.",
          };

    case "COLD_START_WELCOMING":
      return plannerContext.userProfileSummary.dataSufficiency ===
        "cold_start" ||
        plannerContext.userProfileSummary.dataSufficiency === "limited"
        ? { valid: true }
        : {
            valid: false,
            code: "BALANCE_GOAL_UNSUPPORTED_COLD_START",
            message:
              "COLD_START_WELCOMING requires dataSufficiency to be 'cold_start' or 'limited'.",
          };
  }
}

/**
 * Validates that `overallBalanceGoal` is coherently supported by the validated
 * selections and does not contradict the selected strategy or user autonomy.
 */
export function checkOverallBalanceGoalCoherence(
  decision: LLMDecisionDTO,
  resolvedSelections: ReadonlyArray<{
    option: CandidateOption;
    selection: LLMDecisionSelection;
  }>,
  plannerContext: PlannerContextDTO,
): CoherenceCheckResult {
  const selectionGoals = resolvedSelections.map(
    (item) => item.selection.balanceGoal,
  );
  if (!selectionGoals.includes(decision.overallBalanceGoal)) {
    return {
      valid: false,
      code: "OVERALL_BALANCE_GOAL_CONTRADICTION",
      message: `overallBalanceGoal '${decision.overallBalanceGoal}' is not supported by any validated selection balanceGoal (${selectionGoals.join(", ")}).`,
    };
  }

  const effectiveNovelty = getEffectiveNoveltyPreference(plannerContext);
  if (
    effectiveNovelty === "familiar" &&
    decision.overallBalanceGoal === "GENTLE_NOVELTY" &&
    resolvedSelections.every((s) => s.option.noveltyBucket === "stretch")
  ) {
    return {
      valid: false,
      code: "OVERALL_BALANCE_GOAL_VIOLATES_FAMILIAR_AUTONOMY",
      message:
        "overallBalanceGoal 'GENTLE_NOVELTY' cannot promote stretch-only options for a 'familiar' user.",
    };
  }

  return { valid: true };
}
