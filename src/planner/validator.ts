import {
  getPublicVenueById,
  LLMDecisionDTOSchema,
  type CandidateOption,
  type EvidenceItemDTO,
  type LLMDecisionDTO,
  type PlannerContextDTO,
  type ServerHydrationTarget,
  type ServerPlanningEnvelope,
} from "@/contracts";
import {
  checkBalanceGoalCoherence,
  checkObjectiveFidelityCoherence,
  checkOverallBalanceGoalCoherence,
  checkOverrideTopRankCoherence,
  getEffectiveMaxSelections,
  isOptionCompatibleWithObjective,
} from "./coherenceMatrix";

export interface ValidationFailure {
  code: string;
  message: string;
}

export type DecisionValidationResult =
  | {
      valid: true;
      decision: LLMDecisionDTO;
      resolvedSelections: Array<{
        option: CandidateOption;
        target: ServerHydrationTarget;
        citedItems: EvidenceItemDTO[];
        selection: LLMDecisionDTO["selections"][number];
      }>;
    }
  | {
      valid: false;
      failures: ValidationFailure[];
    };

function isSupportedEventOptionType(optionType: string): boolean {
  return (
    optionType === "existing_event" || optionType === "neighbor_activity_bundle"
  );
}

function isSupportedEventTargetType(targetType: string): boolean {
  return (
    targetType === "existing_event" || targetType === "neighbor_activity_draft"
  );
}

function isTargetTypeCompatible(
  optionType: CandidateOption["optionType"],
  targetType: ServerHydrationTarget["targetType"],
): boolean {
  return (
    (optionType === "existing_event" && targetType === "existing_event") ||
    (optionType === "neighbor_activity_bundle" &&
      targetType === "neighbor_activity_draft")
  );
}

function checkLiveTargetConstraints(
  target: ServerHydrationTarget,
  nowMs: number,
): ValidationFailure | null {
  switch (target.targetType) {
    case "existing_event": {
      if (target.event.viewerStatus !== "none") {
        return {
          code: "LIVE_EVENT_ALREADY_JOINED",
          message: `Event ${target.eventId} is already joined or organized by the user.`,
        };
      }
      if (target.event.spotsRemaining < 1) {
        return {
          code: "LIVE_EVENT_FULL",
          message: `Event ${target.eventId} has no remaining spots.`,
        };
      }
      const startMs = Date.parse(target.event.startsAt);
      const endMs = Date.parse(target.event.endsAt);
      if (!Number.isFinite(startMs) || startMs <= nowMs) {
        return {
          code: "LIVE_EVENT_ALREADY_STARTED",
          message: `Event ${target.eventId} has already started.`,
        };
      }
      if (!Number.isFinite(endMs) || endMs <= startMs) {
        return {
          code: "LIVE_EVENT_INVALID_WINDOW",
          message: `Event ${target.eventId} ends before or at startsAt.`,
        };
      }
      if (!getPublicVenueById(target.event.venueId)) {
        return {
          code: "LIVE_INVALID_VENUE",
          message: `Event ${target.eventId} references an unknown venue.`,
        };
      }
      return null;
    }
    case "neighbor_activity_draft": {
      const draft = target.activityDraft;
      if (!getPublicVenueById(draft.venueId)) {
        return {
          code: "LIVE_INVALID_VENUE",
          message: `Draft ${target.draftId} references an unknown venue.`,
        };
      }
      const startMs = Date.parse(draft.startsAt);
      const endMs = Date.parse(draft.endsAt);
      if (!Number.isFinite(startMs) || startMs <= nowMs) {
        return {
          code: "LIVE_DRAFT_IN_PAST",
          message: `Draft ${target.draftId} starts in the past.`,
        };
      }
      if (!Number.isFinite(endMs) || endMs <= startMs) {
        return {
          code: "LIVE_DRAFT_INVALID_WINDOW",
          message: `Draft ${target.draftId} ends before or at startsAt.`,
        };
      }
      if (draft.maxParticipants < 1 + draft.suggestedParticipants.length) {
        return {
          code: "LIVE_DRAFT_CAPACITY_TOO_SMALL",
          message: `Draft ${target.draftId} capacity cannot accommodate organizer and suggested participants.`,
        };
      }
      return null;
    }
    default:
      return {
        code: "UNSUPPORTED_PERSON_PROPOSAL",
        message: "Only event and activity targets are permitted.",
      };
  }
}

/**
 * Returns a PlannerContextDTO pruned to only options whose server-side
 * hydration target is present, compatible, event-centered, and passes live target constraints.
 * Used before deterministic fallback so stale rank-#1 options do not mask valid alternatives.
 */
export function pruneInvalidOptionsForFallback(
  envelope: ServerPlanningEnvelope,
  nowIso: string = envelope.createdAt,
): PlannerContextDTO {
  const nowMs = Date.parse(nowIso);
  if (!Number.isFinite(nowMs)) {
    return {
      ...envelope.plannerContext,
      feasibleOptions: [],
    };
  }

  const validOptions = envelope.plannerContext.feasibleOptions.filter(
    (option) => {
      if (!isSupportedEventOptionType(option.optionType)) return false;
      if (!isOptionCompatibleWithObjective(option, envelope.plannerContext)) {
        return false;
      }
      const target = envelope.pseudonymMap[option.optionToken];
      if (!target) return false;
      if (!isSupportedEventTargetType(target.targetType)) return false;
      if (!isTargetTypeCompatible(option.optionType, target.targetType)) {
        return false;
      }
      return checkLiveTargetConstraints(target, nowMs) === null;
    },
  );

  return {
    ...envelope.plannerContext,
    feasibleOptions: validOptions,
  };
}

/**
 * Layer 4 Deterministic Validator executed identically on BOTH LLM decisions
 * and deterministic fallback decisions.
 */
export function validateDecision(
  rawDecision: unknown,
  envelope: ServerPlanningEnvelope,
  nowIso: string = envelope.createdAt,
): DecisionValidationResult {
  const parsed = LLMDecisionDTOSchema.safeParse(rawDecision);
  if (!parsed.success) {
    return {
      valid: false,
      failures: parsed.error.issues.map((issue) => ({
        code: "SCHEMA_VALIDATION_FAILED",
        message: `${issue.path.join(".") || "root"}: ${issue.message}`,
      })),
    };
  }

  const decision = parsed.data;
  const failures: ValidationFailure[] = [];
  const { plannerContext, pseudonymMap } = envelope;

  const effectiveMaxSelections = getEffectiveMaxSelections(plannerContext);
  if (decision.selections.length > effectiveMaxSelections) {
    failures.push({
      code: "EXCEEDS_MAX_SELECTIONS",
      message: `Selected ${decision.selections.length} options, max allowed is ${effectiveMaxSelections}.`,
    });
  }

  const optionByToken = new Map<string, CandidateOption>(
    plannerContext.feasibleOptions.map((opt) => [opt.optionToken, opt]),
  );

  const nowMs = Date.parse(nowIso);
  if (!Number.isFinite(nowMs)) {
    return {
      valid: false,
      failures: [
        {
          code: "INVALID_VALIDATION_TIMESTAMP",
          message: `Validation timestamp '${nowIso}' is invalid.`,
        },
      ],
    };
  }
  const resolvedSelections: Array<{
    option: CandidateOption;
    target: ServerHydrationTarget;
    citedItems: EvidenceItemDTO[];
    selection: LLMDecisionDTO["selections"][number];
  }> = [];

  for (const selection of decision.selections) {
    const option = optionByToken.get(selection.optionToken);
    if (!option) {
      failures.push({
        code: "UNKNOWN_OPTION_TOKEN",
        message: `optionToken '${selection.optionToken}' is not in feasibleOptions.`,
      });
      continue;
    }

    const target = pseudonymMap[selection.optionToken];
    if (!target) {
      failures.push({
        code: "MISSING_PSEUDONYM_TARGET",
        message: `optionToken '${selection.optionToken}' is missing from server pseudonymMap.`,
      });
      continue;
    }

    if (
      !isSupportedEventOptionType(option.optionType) ||
      !isSupportedEventTargetType(target.targetType)
    ) {
      failures.push({
        code: "UNSUPPORTED_PERSON_PROPOSAL",
        message: `Option '${selection.optionToken}' is not a supported event or activity proposal.`,
      });
      continue;
    }

    if (!isTargetTypeCompatible(option.optionType, target.targetType)) {
      failures.push({
        code: "TARGET_TYPE_MISMATCH",
        message: `optionType '${option.optionType}' does not match targetType '${target.targetType}'.`,
      });
      continue;
    }

    const evidenceById = new Map<string, EvidenceItemDTO>(
      option.evidence.map((ev) => [ev.evidenceId, ev]),
    );
    const citedItems: EvidenceItemDTO[] = [];
    for (const evId of selection.citedEvidenceIds) {
      const item = evidenceById.get(evId);
      if (!item) {
        failures.push({
          code: "INVALID_EVIDENCE_CITATION",
          message: `evidenceId '${evId}' does not belong to option '${selection.optionToken}'.`,
        });
      } else {
        citedItems.push(item);
      }
    }

    if (citedItems.length !== selection.citedEvidenceIds.length) {
      continue;
    }

    const overrideCheck = checkOverrideTopRankCoherence(
      selection,
      option,
      citedItems,
      plannerContext,
    );
    if (!overrideCheck.valid) {
      failures.push({
        code: overrideCheck.code ?? "OVERRIDE_COHERENCE_FAILED",
        message: overrideCheck.message ?? "Override reason failed coherence.",
      });
    }

    const goalCheck = checkBalanceGoalCoherence(
      selection,
      option,
      citedItems,
      plannerContext,
    );
    if (!goalCheck.valid) {
      failures.push({
        code: goalCheck.code ?? "BALANCE_GOAL_COHERENCE_FAILED",
        message: goalCheck.message ?? "Balance goal failed coherence.",
      });
    }

    const liveFailure = checkLiveTargetConstraints(target, nowMs);
    if (liveFailure) {
      failures.push(liveFailure);
    }

    resolvedSelections.push({
      option,
      target,
      citedItems,
      selection,
    });
  }

  if (failures.length === 0 && resolvedSelections.length > 0) {
    const overallCheck = checkOverallBalanceGoalCoherence(
      decision,
      resolvedSelections,
      plannerContext,
    );
    if (!overallCheck.valid) {
      failures.push({
        code: overallCheck.code ?? "OVERALL_BALANCE_GOAL_CONTRADICTION",
        message:
          overallCheck.message ??
          "overallBalanceGoal failed coherence with validated selections.",
      });
    }

    const eligibleOptions = pruneInvalidOptionsForFallback(
      envelope,
      nowIso,
    ).feasibleOptions;
    const objectiveCheck = checkObjectiveFidelityCoherence(
      resolvedSelections,
      eligibleOptions,
      plannerContext,
    );
    if (!objectiveCheck.valid) {
      failures.push({
        code: objectiveCheck.code ?? "OBJECTIVE_FIDELITY_FAILED",
        message:
          objectiveCheck.message ??
          "Selections failed objective-specific fidelity checks.",
      });
    }
  }

  if (failures.length > 0) {
    return { valid: false, failures };
  }

  return {
    valid: true,
    decision,
    resolvedSelections,
  };
}
