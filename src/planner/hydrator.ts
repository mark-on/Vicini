import { randomUUID } from "node:crypto";
import {
  OrganizationPlanDTOSchema,
  PersistableProposalRecordSchema,
  type DecisionSource,
  type EmptyReasonCode,
  type FallbackReasonCode,
  type HydratedProposalDTO,
  type OrganizationPlanDTO,
  type PersistableProposalRecord,
  type ServerPlanningEnvelope,
} from "@/contracts";
import {
  renderEmptyStrategyIt,
  renderEvidenceReasonIt,
  renderOverallStrategyIt,
} from "./templates";
import type { DecisionValidationResult } from "./validator";

type ValidatedDecisionResult = Extract<
  DecisionValidationResult,
  { valid: true }
>;

export interface HydratePlanInput {
  envelope: ServerPlanningEnvelope;
  validated: ValidatedDecisionResult;
  decisionSource: Exclude<DecisionSource, "not_applicable_empty">;
  fallbackReasonCode?: FallbackReasonCode;
  proposalIdFactory?: (index: number) => string;
}

export interface HydratedPlanBundle {
  plan: OrganizationPlanDTO;
  persistableRecords: PersistableProposalRecord[];
}

function defaultEmptyReasonForObjective(
  objectiveType: ServerPlanningEnvelope["plannerContext"]["objective"]["objectiveType"],
): EmptyReasonCode {
  switch (objectiveType) {
    case "discover_people":
      return "NO_DISCOVERABLE_PEOPLE";
    case "organize_neighbors_activity":
      return "NO_CONSENTED_NEIGHBORS";
    default:
      return "NO_UPCOMING_EVENTS";
  }
}

export function buildEmptyOrganizationPlan(
  envelope: ServerPlanningEnvelope,
  overrideEmptyReason?: EmptyReasonCode,
): HydratedPlanBundle {
  const emptyReasonCode =
    overrideEmptyReason ??
    envelope.emptyReasonCode ??
    defaultEmptyReasonForObjective(envelope.plannerContext.objective.objectiveType);

  const plan = OrganizationPlanDTOSchema.parse({
    status: "no_feasible_options",
    objectiveType: envelope.plannerContext.objective.objectiveType,
    decisionSource: "not_applicable_empty",
    emptyReasonCode,
    adaptedFromDailyQuestion: false,
    dataSufficiency: envelope.plannerContext.userProfileSummary.dataSufficiency,
    generatedAt: envelope.createdAt,
    proposalExpiresAt: envelope.expiresAt,
    stateFingerprint: envelope.stateFingerprint,
    overallStrategyIt: renderEmptyStrategyIt(emptyReasonCode),
    proposals: [],
  });

  return {
    plan,
    persistableRecords: [],
  };
}

/**
 * Layer 4 Server Hydrator.
 * Combines a validated LLMDecisionDTO with the server-only PseudonymMap to
 * produce:
 *   1. `plan`: client-safe OrganizationPlanDTO with audited Italian templates.
 *   2. `persistableRecords`: authoritative server-only records for Developer 2's
 *      `PlannerProposalService.savePendingProposals(...)`.
 */
export function hydrateOrganizationPlan(
  input: HydratePlanInput,
): HydratedPlanBundle {
  const {
    envelope,
    validated,
    decisionSource,
    fallbackReasonCode,
    proposalIdFactory = () => `prop_${randomUUID()}`,
  } = input;

  const proposals: HydratedProposalDTO[] = [];
  const persistableRecords: PersistableProposalRecord[] = [];
  let adaptedFromDailyQuestion = false;
  let adaptedFromTodaysDailyQuestion = false;

  for (let i = 0; i < validated.resolvedSelections.length; i += 1) {
    const resolved = validated.resolvedSelections[i]!;
    const { option, target, citedItems, selection } = resolved;
    const proposalId = proposalIdFactory(i);

    for (const ev of citedItems) {
      if (ev.factCode === "DAILY_QUESTION_ALIGNMENT") {
        adaptedFromDailyQuestion = true;
        if (ev.factDetail.daysAgo === 0) {
          adaptedFromTodaysDailyQuestion = true;
        }
      }
    }

    const reasonsIt = citedItems.map(renderEvidenceReasonIt);
    const commonBase = {
      proposalId,
      engineRank: option.engineRank,
      noveltyBucket: option.noveltyBucket,
      balanceGoal: selection.balanceGoal,
      overrideTopRankReason: selection.overrideTopRankReason,
      citedEvidenceIds: selection.citedEvidenceIds,
      reasonsIt,
    };

    if (target.targetType === "existing_event") {
      proposals.push({
        ...commonBase,
        proposalType: "existing_event",
        requiresConfirmationAction: "join_event",
        event: target.event,
      });
      persistableRecords.push(
        PersistableProposalRecordSchema.parse({
          proposalId,
          envelopeId: envelope.envelopeId,
          ownerUserId: envelope.sessionUserId,
          objectiveType: envelope.plannerContext.objective.objectiveType,
          proposalType: "existing_event",
          requiresConfirmationAction: "join_event",
          stateFingerprint: envelope.stateFingerprint,
          createdAt: envelope.createdAt,
          expiresAt: envelope.expiresAt,
          authoritativeTarget: {
            action: "join_event",
            eventId: target.eventId,
          },
        }),
      );
    } else if (target.targetType === "discoverable_person") {
      proposals.push({
        ...commonBase,
        proposalType: "discoverable_person",
        requiresConfirmationAction: "request_connection",
        person: target.person,
      });
      persistableRecords.push(
        PersistableProposalRecordSchema.parse({
          proposalId,
          envelopeId: envelope.envelopeId,
          ownerUserId: envelope.sessionUserId,
          objectiveType: envelope.plannerContext.objective.objectiveType,
          proposalType: "discoverable_person",
          requiresConfirmationAction: "request_connection",
          stateFingerprint: envelope.stateFingerprint,
          createdAt: envelope.createdAt,
          expiresAt: envelope.expiresAt,
          authoritativeTarget: {
            action: "request_connection",
            targetUserId: target.targetUserId,
          },
        }),
      );
    } else {
      const draft = target.activityDraft;
      proposals.push({
        ...commonBase,
        proposalType: "neighbor_activity_draft",
        requiresConfirmationAction: "create_and_invite_event",
        activityDraft: draft,
      });
      persistableRecords.push(
        PersistableProposalRecordSchema.parse({
          proposalId,
          envelopeId: envelope.envelopeId,
          ownerUserId: envelope.sessionUserId,
          objectiveType: envelope.plannerContext.objective.objectiveType,
          proposalType: "neighbor_activity_draft",
          requiresConfirmationAction: "create_and_invite_event",
          stateFingerprint: envelope.stateFingerprint,
          createdAt: envelope.createdAt,
          expiresAt: envelope.expiresAt,
          authoritativeTarget: {
            action: "create_and_invite_event",
            venueId: draft.venueId,
            title: draft.title,
            description: draft.description,
            categoryTag: draft.categoryTag,
            startsAt: draft.startsAt,
            endsAt: draft.endsAt,
            timeWindowCode: target.timeWindowCode,
            maxParticipants: draft.maxParticipants,
            accessibilityTags: draft.accessibilityTags,
            participantSnapshots: target.participantRevalidationSnapshots,
          },
        }),
      );
    }
  }

  const plan = OrganizationPlanDTOSchema.parse({
    status: "proposals_ready",
    objectiveType: envelope.plannerContext.objective.objectiveType,
    decisionSource,
    ...(decisionSource === "deterministic_fallback" && fallbackReasonCode
      ? { fallbackReasonCode }
      : {}),
    adaptedFromDailyQuestion,
    dataSufficiency: envelope.plannerContext.userProfileSummary.dataSufficiency,
    generatedAt: envelope.createdAt,
    proposalExpiresAt: envelope.expiresAt,
    stateFingerprint: envelope.stateFingerprint,
    overallStrategyIt: renderOverallStrategyIt(
      validated.decision.overallBalanceGoal,
      adaptedFromDailyQuestion,
      adaptedFromTodaysDailyQuestion,
    ),
    proposals,
  });

  return {
    plan,
    persistableRecords,
  };
}
