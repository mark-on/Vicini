import {
  BALANCE_GOAL_CODES,
  OVERRIDE_TOP_RANK_REASONS,
  type BalanceGoalCode,
  type CandidateOption,
  type EvidenceFactCode,
  type EvidenceItemDTO,
  type LLMDecisionDTO,
  type LLMDecisionSelection,
  type OverrideTopRankReason,
  type PlannerContextDTO,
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

/**
 * Checks whether a feasible option obeys the user's explicit objective type
 * and strict day-group constraint without substituting an incompatible flow.
 */
export function isOptionCompatibleWithObjective(
  option: CandidateOption,
  plannerContext: PlannerContextDTO,
): boolean {
  const { objective } = plannerContext;

  if (
    objective.strictTimeConstraint &&
    objective.preferredDayGroup !== "any" &&
    !option.timeWindowCode.startsWith(objective.preferredDayGroup)
  ) {
    return false;
  }

  switch (objective.objectiveType) {
    case "organize_neighbors_activity":
      return option.optionType === "neighbor_activity_bundle";
    case "discover_activities":
    case "meet_new_people_via_activity":
      return option.optionType === "existing_event";
    case "maintain_relationships":
      return (
        option.optionType === "neighbor_activity_bundle" ||
        (option.optionType === "existing_event" &&
          hasFact(
            option.evidence,
            "FAMILIAR_FACE_PRESENT",
            "RELATIONSHIP_MAINTENANCE_DUE",
          ))
      );
  }
}

/**
 * Checks whether selecting an option respects explicit 'familiar' user autonomy
 * when familiar alternatives are available.
 */
export function isOptionAutonomyPermitted(
  option: CandidateOption,
  plannerContext: PlannerContextDTO,
  eligibleOptions: readonly CandidateOption[] = plannerContext.feasibleOptions,
): boolean {
  const effectiveNovelty = getEffectiveNoveltyPreference(plannerContext);
  if (effectiveNovelty !== "familiar" || option.noveltyBucket !== "stretch") {
    return true;
  }
  const hasFamiliarAlternative = eligibleOptions.some(
    (opt) => opt.noveltyBucket === "familiar",
  );
  return !(hasFamiliarAlternative && option.engineRank > 1);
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

/**
 * Enforces objective-specific fidelity across validated selections so the LLM
 * cannot silently ignore an explicit user social goal or strict day constraint
 * when compatible live-valid options exist.
 */
export function checkObjectiveFidelityCoherence(
  resolvedSelections: ReadonlyArray<{
    option: CandidateOption;
    selection: LLMDecisionSelection;
  }>,
  eligibleOptions: readonly CandidateOption[],
  plannerContext: PlannerContextDTO,
): CoherenceCheckResult {
  const { objective } = plannerContext;

  for (const { option, selection } of resolvedSelections) {
    if (
      objective.strictTimeConstraint &&
      objective.preferredDayGroup !== "any" &&
      !option.timeWindowCode.startsWith(objective.preferredDayGroup)
    ) {
      return {
        valid: false,
        code: "OBJECTIVE_TIME_CONSTRAINT_VIOLATION",
        message: `Option '${option.optionToken}' (${option.timeWindowCode}) violates strict preferredDayGroup '${objective.preferredDayGroup}'.`,
      };
    }

    if (!isOptionCompatibleWithObjective(option, plannerContext)) {
      return {
        valid: false,
        code: "OBJECTIVE_OPTION_TYPE_MISMATCH",
        message: `Option '${option.optionToken}' (${option.optionType}) is incompatible with objectiveType '${objective.objectiveType}'.`,
      };
    }

    if (
      (objective.objectiveType === "maintain_relationships" ||
        objective.objectiveType === "organize_neighbors_activity") &&
      selection.balanceGoal !== "MAINTAIN_RELATIONSHIPS" &&
      selection.balanceGoal !== "GROUP_HARMONY"
    ) {
      return {
        valid: false,
        code: "OBJECTIVE_FIDELITY_RELATIONSHIP_MISMATCH",
        message: `Objective '${objective.objectiveType}' requires MAINTAIN_RELATIONSHIPS or GROUP_HARMONY (got '${selection.balanceGoal}').`,
      };
    }
  }

  const autonomyEligible = eligibleOptions.filter(
    (opt) =>
      isOptionCompatibleWithObjective(opt, plannerContext) &&
      isOptionAutonomyPermitted(opt, plannerContext, eligibleOptions),
  );

  if (isSocialExpansionObjective(plannerContext)) {
    const hasExpandOption = autonomyEligible.some(
      (opt) =>
        opt.optionType === "existing_event" &&
        hasFact(
          opt.evidence,
          "NEW_PEOPLE_OPPORTUNITY",
          "MUTUAL_CONNECTION_BRIDGE",
        ),
    );
    if (
      hasExpandOption &&
      !resolvedSelections.some(
        (s) => s.selection.balanceGoal === "EXPAND_SOCIAL_CIRCLE",
      )
    ) {
      return {
        valid: false,
        code: "OBJECTIVE_FIDELITY_SOCIAL_EXPANSION_MISSED",
        message:
          "Social expansion objective requires at least one EXPAND_SOCIAL_CIRCLE selection when compatible new-people event options exist.",
      };
    }
  }

  const effectiveNovelty = getEffectiveNoveltyPreference(plannerContext);
  if (
    isHobbyExplorationObjective(plannerContext) &&
    effectiveNovelty !== "familiar"
  ) {
    const hasHobbyOption = autonomyEligible.some(
      (opt) =>
        opt.optionType === "existing_event" &&
        (opt.noveltyBucket === "stretch" ||
          hasFact(
            opt.evidence,
            "DAILY_QUESTION_ALIGNMENT",
            "GENTLE_AFFINITY_BRIDGE",
          )),
    );
    if (
      hasHobbyOption &&
      !resolvedSelections.some(
        (s) => s.selection.balanceGoal === "GENTLE_NOVELTY",
      )
    ) {
      return {
        valid: false,
        code: "OBJECTIVE_FIDELITY_HOBBY_EXPLORATION_MISSED",
        message:
          "Hobby exploration objective requires at least one GENTLE_NOVELTY selection when compatible novelty/hobby options exist.",
      };
    }
  }

  return { valid: true };
}

export interface ContextFeasibleEnums {
  optionTokens: string[];
  evidenceIds: string[];
  balanceGoals: BalanceGoalCode[];
  overrideReasons: OverrideTopRankReason[];
}

/**
 * Computes the exact closed-world JSON Schema enums legally satisfiable by
 * the current PlannerContextDTO under the Layer 4 Coherence Matrix and
 * user-autonomy/objective rules.
 */
export function getContextFeasibleEnums(
  plannerContext: PlannerContextDTO,
): ContextFeasibleEnums {
  const compatibleOptions = plannerContext.feasibleOptions.filter(
    (opt) =>
      isOptionCompatibleWithObjective(opt, plannerContext) &&
      isOptionAutonomyPermitted(opt, plannerContext),
  );
  const effectiveOptions =
    compatibleOptions.length > 0
      ? compatibleOptions
      : plannerContext.feasibleOptions;

  const optionTokens = effectiveOptions.map((opt) => opt.optionToken);
  const evidenceIds = Array.from(
    new Set(
      effectiveOptions.flatMap((opt) => opt.evidence.map((ev) => ev.evidenceId)),
    ),
  );

  const isRelationshipObjective =
    plannerContext.objective.objectiveType === "maintain_relationships" ||
    plannerContext.objective.objectiveType === "organize_neighbors_activity";

  const candidateGoals = isRelationshipObjective
    ? (["MAINTAIN_RELATIONSHIPS", "GROUP_HARMONY"] as const)
    : BALANCE_GOAL_CODES;

  const validGoals = candidateGoals.filter((goal) =>
    effectiveOptions.some((opt) =>
      checkBalanceGoalCoherence(
        {
          optionToken: opt.optionToken,
          citedEvidenceIds: opt.evidence.slice(0, 3).map((e) => e.evidenceId),
          balanceGoal: goal,
          overrideTopRankReason: "NONE_TOP_RANK",
        },
        opt,
        opt.evidence,
        plannerContext,
      ).valid,
    ),
  );

  const validOverrides = OVERRIDE_TOP_RANK_REASONS.filter((reason) =>
    effectiveOptions.some((opt) =>
      checkOverrideTopRankCoherence(
        {
          optionToken: opt.optionToken,
          citedEvidenceIds: opt.evidence.slice(0, 3).map((e) => e.evidenceId),
          balanceGoal: validGoals[0] ?? "COMFORT_AND_FAMILIARITY",
          overrideTopRankReason: reason,
        },
        opt,
        opt.evidence,
        plannerContext,
      ).valid,
    ),
  );

  return {
    optionTokens,
    evidenceIds,
    balanceGoals:
      validGoals.length > 0 ? [...validGoals] : [...BALANCE_GOAL_CODES],
    overrideReasons:
      validOverrides.length > 0
        ? [...validOverrides]
        : [...OVERRIDE_TOP_RANK_REASONS],
  };
}
