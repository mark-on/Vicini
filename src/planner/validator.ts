import {
  getPublicVenueById,
  LLMDecisionDTOSchema,
  type CandidateOption,
  type EvidenceItemDTO,
  type LLMDecisionDTO,
  type ServerHydrationTarget,
  type ServerPlanningEnvelope,
} from "@/contracts";
import {
  checkBalanceGoalCoherence,
  checkOverrideTopRankCoherence,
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

function isTargetTypeCompatible(
  optionType: CandidateOption["optionType"],
  targetType: ServerHydrationTarget["targetType"],
): boolean {
  return (
    (optionType === "existing_event" && targetType === "existing_event") ||
    (optionType === "discoverable_person" &&
      targetType === "discoverable_person") ||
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
      if (target.event.spotsRemaining < 1) {
        return {
          code: "LIVE_EVENT_FULL",
          message: `Event ${target.eventId} has no remaining spots.`,
        };
      }
      if (Date.parse(target.event.startsAt) <= nowMs) {
        return {
          code: "LIVE_EVENT_ALREADY_STARTED",
          message: `Event ${target.eventId} has already started.`,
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
    case "discoverable_person":
      return null;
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
      if (startMs <= nowMs) {
        return {
          code: "LIVE_DRAFT_IN_PAST",
          message: `Draft ${target.draftId} starts in the past.`,
        };
      }
      if (endMs <= startMs) {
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
  }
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

  if (decision.selections.length > plannerContext.objective.maxSelections) {
    failures.push({
      code: "EXCEEDS_MAX_SELECTIONS",
      message: `Selected ${decision.selections.length} options, max allowed is ${plannerContext.objective.maxSelections}.`,
    });
  }

  const optionByToken = new Map<string, CandidateOption>(
    plannerContext.feasibleOptions.map((opt) => [opt.optionToken, opt]),
  );

  const nowMs = Date.parse(nowIso);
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

  if (failures.length > 0) {
    return { valid: false, failures };
  }

  return {
    valid: true,
    decision,
    resolvedSelections,
  };
}
