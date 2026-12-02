import type {
  BalanceGoalCode,
  CandidateOption,
  EvidenceFactCode,
  EvidenceItemDTO,
  LLMDecisionDTO,
  OverrideTopRankReason,
  PlannerContextDTO,
} from "@/contracts";
import {
  getEffectiveMaxSelections,
  getEffectiveNoveltyPreference,
  isHobbyExplorationObjective,
  isOptionCompatibleWithObjective,
  isSocialExpansionObjective,
} from "./coherenceMatrix";

function findEvidence(
  option: CandidateOption,
  ...codes: EvidenceFactCode[]
): EvidenceItemDTO | undefined {
  return option.evidence.find((e) => codes.includes(e.factCode));
}

function pickCoherentOverrideReason(
  option: CandidateOption,
  plannerContext: PlannerContextDTO,
): { reason: OverrideTopRankReason; requiredEvidence?: EvidenceItemDTO } | null {
  if (option.engineRank === 1) {
    return { reason: "NONE_TOP_RANK" };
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
    return null;
  }

  const isLowPressure =
    plannerContext.userProfileSummary.socialActivityPace === "low" ||
    plannerContext.userProfileSummary.recentDeclineCount >= 3;
  const socialExpansion = isSocialExpansionObjective(plannerContext);
  const hobbyExploration = isHobbyExplorationObjective(plannerContext);

  const dq = findEvidence(option, "DAILY_QUESTION_ALIGNMENT");
  if (dq && (!isLowPressure || option.noveltyBucket === "familiar")) {
    return { reason: "DAILY_QUESTION_PRIORITY", requiredEvidence: dq };
  }

  if (isLowPressure) {
    const lowPressure = findEvidence(
      option,
      "ACCESSIBILITY_FIT",
      "LOW_PRESSURE_SMALL_GROUP",
    );
    if (lowPressure) {
      return { reason: "LOWER_SOCIAL_PRESSURE_FIT", requiredEvidence: lowPressure };
    }
  }

  if (socialExpansion) {
    const cliqueBreaker = findEvidence(
      option,
      "NEW_PEOPLE_OPPORTUNITY",
      "MUTUAL_CONNECTION_BRIDGE",
    );
    if (cliqueBreaker) {
      return { reason: "AVOID_ROUTINE_CLIQUE", requiredEvidence: cliqueBreaker };
    }
  }

  if (hobbyExploration && effectiveNovelty !== "familiar" && option.noveltyBucket === "stretch") {
    const noveltyEv = findEvidence(
      option,
      "GENTLE_AFFINITY_BRIDGE",
      "NEW_PEOPLE_OPPORTUNITY",
    );
    if (noveltyEv) {
      return { reason: "BETTER_NOVELTY_BALANCE", requiredEvidence: noveltyEv };
    }
  }

  const lowPressure = findEvidence(
    option,
    "ACCESSIBILITY_FIT",
    "LOW_PRESSURE_SMALL_GROUP",
  );
  if (lowPressure) {
    return { reason: "LOWER_SOCIAL_PRESSURE_FIT", requiredEvidence: lowPressure };
  }

  if (dq) {
    return { reason: "DAILY_QUESTION_PRIORITY", requiredEvidence: dq };
  }

  const maintenance = findEvidence(option, "RELATIONSHIP_MAINTENANCE_DUE");
  if (maintenance) {
    return {
      reason: "RELATIONSHIP_CONTINUITY_PRIORITY",
      requiredEvidence: maintenance,
    };
  }

  if (option.optionType === "neighbor_activity_bundle") {
    const groupEv = findEvidence(
      option,
      "GROUP_SLOT_COMPATIBILITY",
      "GROUP_SHARED_AFFINITY",
    );
    if (groupEv) {
      return { reason: "STRONGER_GROUP_HARMONY", requiredEvidence: groupEv };
    }
  }

  const cliqueBreaker = findEvidence(
    option,
    "NEW_PEOPLE_OPPORTUNITY",
    "MUTUAL_CONNECTION_BRIDGE",
  );
  if (cliqueBreaker) {
    return { reason: "AVOID_ROUTINE_CLIQUE", requiredEvidence: cliqueBreaker };
  }

  if (effectiveNovelty !== "familiar" && option.noveltyBucket === "stretch") {
    const noveltyEv = findEvidence(
      option,
      "GENTLE_AFFINITY_BRIDGE",
      "NEW_PEOPLE_OPPORTUNITY",
    );
    if (noveltyEv) {
      return { reason: "BETTER_NOVELTY_BALANCE", requiredEvidence: noveltyEv };
    }
  }

  return null;
}

function pickCoherentBalanceGoal(
  option: CandidateOption,
  plannerContext: PlannerContextDTO,
): { goal: BalanceGoalCode; requiredEvidence?: EvidenceItemDTO } | null {
  const effectiveNovelty = getEffectiveNoveltyPreference(plannerContext);
  const socialExpansion = isSocialExpansionObjective(plannerContext);

  if (option.optionType === "neighbor_activity_bundle") {
    if (plannerContext.objective.objectiveType === "maintain_relationships") {
      const maintainEv = findEvidence(
        option,
        "RELATIONSHIP_MAINTENANCE_DUE",
        "FAMILIAR_FACE_PRESENT",
      );
      return { goal: "MAINTAIN_RELATIONSHIPS", requiredEvidence: maintainEv };
    }
    const groupEv = findEvidence(
      option,
      "GROUP_SLOT_COMPATIBILITY",
      "GROUP_SHARED_AFFINITY",
      "ACCESSIBILITY_FIT",
    );
    if (groupEv) {
      return { goal: "GROUP_HARMONY", requiredEvidence: groupEv };
    }
    return { goal: "MAINTAIN_RELATIONSHIPS" };
  }

  if (socialExpansion) {
    const expandEv = findEvidence(
      option,
      "NEW_PEOPLE_OPPORTUNITY",
      "MUTUAL_CONNECTION_BRIDGE",
    );
    if (expandEv) {
      return { goal: "EXPAND_SOCIAL_CIRCLE", requiredEvidence: expandEv };
    }
  }

  if (plannerContext.objective.objectiveType === "maintain_relationships") {
    const maintainEv = findEvidence(
      option,
      "RELATIONSHIP_MAINTENANCE_DUE",
      "FAMILIAR_FACE_PRESENT",
    );
    if (maintainEv) {
      return { goal: "MAINTAIN_RELATIONSHIPS", requiredEvidence: maintainEv };
    }
  }

  const dqOrBridge = findEvidence(
    option,
    "DAILY_QUESTION_ALIGNMENT",
    "GENTLE_AFFINITY_BRIDGE",
  );
  if (
    effectiveNovelty !== "familiar" &&
    (option.noveltyBucket === "stretch" || dqOrBridge)
  ) {
    return { goal: "GENTLE_NOVELTY", requiredEvidence: dqOrBridge };
  }

  const comfortEv = findEvidence(
    option,
    "EXPLICIT_INTEREST_MATCH",
    "SAME_OR_ADJACENT_NEIGHBORHOOD",
    "AVAILABILITY_OVERLAP",
    "LOW_PRESSURE_SMALL_GROUP",
  );
  if (option.noveltyBucket === "familiar" && comfortEv) {
    return { goal: "COMFORT_AND_FAMILIARITY", requiredEvidence: comfortEv };
  }

  if (effectiveNovelty !== "familiar" && dqOrBridge) {
    return { goal: "GENTLE_NOVELTY", requiredEvidence: dqOrBridge };
  }

  const expandEv = findEvidence(
    option,
    "NEW_PEOPLE_OPPORTUNITY",
    "MUTUAL_CONNECTION_BRIDGE",
  );
  if (expandEv) {
    return { goal: "EXPAND_SOCIAL_CIRCLE", requiredEvidence: expandEv };
  }

  const maintainEv = findEvidence(
    option,
    "RELATIONSHIP_MAINTENANCE_DUE",
    "FAMILIAR_FACE_PRESENT",
  );
  if (maintainEv) {
    return { goal: "MAINTAIN_RELATIONSHIPS", requiredEvidence: maintainEv };
  }

  if (
    plannerContext.userProfileSummary.dataSufficiency === "cold_start" ||
    plannerContext.userProfileSummary.dataSufficiency === "limited"
  ) {
    return { goal: "COLD_START_WELCOMING" };
  }

  return null;
}

/**
 * Deterministic fallback organizer emitting the exact same LLMDecisionDTO
 * schema as the runtime LLM. Its output MUST pass through `validateDecision`
 * before hydration (zero unvalidated bypass paths).
 */
export function deterministicFallbackOrganizer(
  plannerContext: PlannerContextDTO,
): LLMDecisionDTO {
  const effectiveNovelty = getEffectiveNoveltyPreference(plannerContext);
  const effectiveMaxSelections = getEffectiveMaxSelections(plannerContext);
  const socialExpansion = isSocialExpansionObjective(plannerContext);
  const hobbyExploration = isHobbyExplorationObjective(plannerContext);
  const isLowPressure =
    plannerContext.userProfileSummary.socialActivityPace === "low" ||
    plannerContext.userProfileSummary.recentDeclineCount >= 3;

  const eventOptions = plannerContext.feasibleOptions.filter(
    (opt) =>
      (opt.optionType === "existing_event" ||
        opt.optionType === "neighbor_activity_bundle") &&
      isOptionCompatibleWithObjective(opt, plannerContext),
  );

  const sorted = [...eventOptions].sort((a, b) => {
    if (effectiveNovelty === "familiar" && a.noveltyBucket !== b.noveltyBucket) {
      return a.noveltyBucket === "familiar" ? -1 : 1;
    }
    if (isLowPressure) {
      const aCalm = Boolean(
        findEvidence(a, "ACCESSIBILITY_FIT", "LOW_PRESSURE_SMALL_GROUP"),
      );
      const bCalm = Boolean(
        findEvidence(b, "ACCESSIBILITY_FIT", "LOW_PRESSURE_SMALL_GROUP"),
      );
      if (aCalm !== bCalm) {
        return aCalm ? -1 : 1;
      }
    }
    if (socialExpansion) {
      const aExpand = Boolean(
        findEvidence(a, "NEW_PEOPLE_OPPORTUNITY", "MUTUAL_CONNECTION_BRIDGE"),
      );
      const bExpand = Boolean(
        findEvidence(b, "NEW_PEOPLE_OPPORTUNITY", "MUTUAL_CONNECTION_BRIDGE"),
      );
      if (aExpand !== bExpand) {
        return aExpand ? -1 : 1;
      }
    }
    const aHasDq = Boolean(findEvidence(a, "DAILY_QUESTION_ALIGNMENT"));
    const bHasDq = Boolean(findEvidence(b, "DAILY_QUESTION_ALIGNMENT"));

    if (effectiveNovelty !== "familiar" && aHasDq !== bHasDq) {
      return aHasDq ? -1 : 1;
    }
    if (hobbyExploration && effectiveNovelty !== "familiar") {
      const aHobby =
        a.noveltyBucket === "stretch" ||
        Boolean(findEvidence(a, "GENTLE_AFFINITY_BRIDGE"));
      const bHobby =
        b.noveltyBucket === "stretch" ||
        Boolean(findEvidence(b, "GENTLE_AFFINITY_BRIDGE"));
      if (aHobby !== bHobby) {
        return aHobby ? -1 : 1;
      }
    }
    return a.engineRank - b.engineRank;
  });

  const selections: LLMDecisionDTO["selections"] = [];

  for (const option of sorted) {
    if (selections.length >= effectiveMaxSelections) {
      break;
    }

    const overridePick = pickCoherentOverrideReason(option, plannerContext);
    const goalPick = pickCoherentBalanceGoal(option, plannerContext);
    if (!overridePick || !goalPick) {
      continue;
    }

    const citedIds: string[] = [];
    const pushUnique = (id: string | undefined) => {
      if (id && !citedIds.includes(id) && citedIds.length < 3) {
        citedIds.push(id);
      }
    };

    pushUnique(overridePick.requiredEvidence?.evidenceId);
    pushUnique(goalPick.requiredEvidence?.evidenceId);
    for (const ev of option.evidence) {
      if (citedIds.length >= 2) break;
      pushUnique(ev.evidenceId);
    }

    if (citedIds.length === 0) {
      continue;
    }

    selections.push({
      optionToken: option.optionToken,
      citedEvidenceIds: citedIds,
      balanceGoal: goalPick.goal,
      overrideTopRankReason: overridePick.reason,
    });
  }

  const overallBalanceGoal: BalanceGoalCode =
    selections[0]?.balanceGoal ??
    (plannerContext.userProfileSummary.dataSufficiency === "cold_start"
      ? "COLD_START_WELCOMING"
      : "COMFORT_AND_FAMILIARITY");

  return {
    overallBalanceGoal,
    selections,
  };
}
