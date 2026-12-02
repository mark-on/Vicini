import { z } from "zod";
import {
  CreateEventResponseSchema,
  EventParticipationResponseSchema,
  EventSummaryDTOSchema,
} from "./events";
import {
  DiscoverablePersonDTOSchema,
  EventInvitationDTOSchema,
  RequestConnectionResponseSchema,
} from "./social";
import {
  AccessibilityTagSchema,
  AgeRangeSchema,
  InterestTagSchema,
  IsoTimestampSchema,
  NeighborhoodSchema,
  NoveltyPreferenceSchema,
  PublicLatitudeSchema,
  PublicLongitudeSchema,
  PublicVenueIdSchema,
  SocialActivityPaceSchema,
  TimeWindowCodeSchema,
  ZoneProximitySchema,
} from "./taxonomy";

// ============================================================================
// 1. Client -> POST /api/planner/organize (OrganizeRequestDTO)
// ============================================================================

export const OBJECTIVE_TYPES = [
  "discover_activities",
  "discover_people",
  "organize_neighbors_activity",
  "maintain_relationships",
  "meet_new_people_via_activity",
] as const;
export const ObjectiveTypeSchema = z.enum(OBJECTIVE_TYPES);
export type ObjectiveType = z.infer<typeof ObjectiveTypeSchema>;

export const PREFERRED_DAY_GROUPS = ["weekday", "weekend", "any"] as const;
export const PreferredDayGroupSchema = z.enum(PREFERRED_DAY_GROUPS);
export type PreferredDayGroup = z.infer<typeof PreferredDayGroupSchema>;

export const UserSocialObjectiveSchema = z
  .object({
    objectiveType: ObjectiveTypeSchema,
    noveltyOverride: NoveltyPreferenceSchema.optional(),
    preferredDayGroup: PreferredDayGroupSchema.optional().default("any"),
    strictTimeConstraint: z.boolean().optional().default(false),
    maxSelections: z.number().int().min(1).max(5),
  })
  .strict();
export type UserSocialObjective = z.infer<typeof UserSocialObjectiveSchema>;

export const OrganizeRequestDTOSchema = z
  .object({
    objective: UserSocialObjectiveSchema,
    excludeIds: z.array(z.string().min(1)).max(20).optional(),
    neighborConnectionIds: z.array(z.string().min(1)).min(1).max(4).optional(),
  })
  .strict();
export type OrganizeRequestDTO = z.infer<typeof OrganizeRequestDTOSchema>;

// ============================================================================
// 2. Social Decision Principles & Typed Closed-World Evidence (EvidenceItemDTO)
// ============================================================================

export const SocialDecisionPrinciplesSchema = z
  .object({
    respectUserAutonomy: z.literal(true),
    respectLowActivityPace: SocialActivityPaceSchema,
    allowOverrideTopNumericalRank: z.literal(true),
    avoidSocialPressure: z.literal(true),
    mustCiteOnlyProvidedEvidenceIds: z.literal(true),
    noUnverifiedConfidenceClaims: z.literal(true),
  })
  .strict();
export type SocialDecisionPrinciples = z.infer<
  typeof SocialDecisionPrinciplesSchema
>;

export const EVIDENCE_FACT_CODES = [
  "DAILY_QUESTION_ALIGNMENT",
  "EXPLICIT_INTEREST_MATCH",
  "GENTLE_AFFINITY_BRIDGE",
  "SAME_OR_ADJACENT_NEIGHBORHOOD",
  "AVAILABILITY_OVERLAP",
  "ACCESSIBILITY_FIT",
  "LOW_PRESSURE_SMALL_GROUP",
  "NEW_PEOPLE_OPPORTUNITY",
  "FAMILIAR_FACE_PRESENT",
  "MUTUAL_CONNECTION_BRIDGE",
  "CO_ATTENDANCE_HISTORY",
  "GROUP_SLOT_COMPATIBILITY",
  "GROUP_SHARED_AFFINITY",
  "RELATIONSHIP_MAINTENANCE_DUE",
] as const;
export const EvidenceFactCodeSchema = z.enum(EVIDENCE_FACT_CODES);
export type EvidenceFactCode = z.infer<typeof EvidenceFactCodeSchema>;

const EvidenceIdSchema = z
  .string()
  .regex(/^ev_\d{2}$/, "evidenceId deve avere formato ev_01..ev_99");

export const EvidenceItemDTOSchema = z.discriminatedUnion("factCode", [
  z
    .object({
      evidenceId: EvidenceIdSchema,
      factCode: z.literal("DAILY_QUESTION_ALIGNMENT"),
      factDetail: z
        .object({
          interestTag: InterestTagSchema,
          daysAgo: z.number().int().min(0).max(7),
        })
        .strict(),
    })
    .strict(),
  z
    .object({
      evidenceId: EvidenceIdSchema,
      factCode: z.literal("EXPLICIT_INTEREST_MATCH"),
      factDetail: z
        .object({
          interestTag: InterestTagSchema,
        })
        .strict(),
    })
    .strict(),
  z
    .object({
      evidenceId: EvidenceIdSchema,
      factCode: z.literal("GENTLE_AFFINITY_BRIDGE"),
      factDetail: z
        .object({
          fromInterestTag: InterestTagSchema,
          toInterestTag: InterestTagSchema,
        })
        .strict(),
    })
    .strict(),
  z
    .object({
      evidenceId: EvidenceIdSchema,
      factCode: z.literal("SAME_OR_ADJACENT_NEIGHBORHOOD"),
      factDetail: z
        .object({
          zoneProximity: z.enum(["same_zone", "adjacent_zone"]),
        })
        .strict(),
    })
    .strict(),
  z
    .object({
      evidenceId: EvidenceIdSchema,
      factCode: z.literal("AVAILABILITY_OVERLAP"),
      factDetail: z
        .object({
          timeWindowCode: TimeWindowCodeSchema,
        })
        .strict(),
    })
    .strict(),
  z
    .object({
      evidenceId: EvidenceIdSchema,
      factCode: z.literal("ACCESSIBILITY_FIT"),
      factDetail: z
        .object({
          accessibilityTag: AccessibilityTagSchema,
        })
        .strict(),
    })
    .strict(),
  z
    .object({
      evidenceId: EvidenceIdSchema,
      factCode: z.literal("LOW_PRESSURE_SMALL_GROUP"),
      factDetail: z
        .object({
          maxParticipants: z.number().int().min(2).max(12),
        })
        .strict(),
    })
    .strict(),
  z
    .object({
      evidenceId: EvidenceIdSchema,
      factCode: z.literal("NEW_PEOPLE_OPPORTUNITY"),
      factDetail: z
        .object({
          newPeopleCount: z.number().int().min(1),
        })
        .strict(),
    })
    .strict(),
  z
    .object({
      evidenceId: EvidenceIdSchema,
      factCode: z.literal("FAMILIAR_FACE_PRESENT"),
      factDetail: z
        .object({
          familiarConnectionsCount: z.number().int().min(1),
        })
        .strict(),
    })
    .strict(),
  z
    .object({
      evidenceId: EvidenceIdSchema,
      factCode: z.literal("MUTUAL_CONNECTION_BRIDGE"),
      factDetail: z
        .object({
          mutualConnectionsCount: z.number().int().min(1),
        })
        .strict(),
    })
    .strict(),
  z
    .object({
      evidenceId: EvidenceIdSchema,
      factCode: z.literal("CO_ATTENDANCE_HISTORY"),
      factDetail: z
        .object({
          sharedPastEventsCount: z.number().int().min(1),
        })
        .strict(),
    })
    .strict(),
  z
    .object({
      evidenceId: EvidenceIdSchema,
      factCode: z.literal("GROUP_SLOT_COMPATIBILITY"),
      factDetail: z
        .object({
          confirmedCompatibleCount: z.number().int().min(0),
          unknownAvailabilityCount: z.number().int().min(0),
          totalGroupSize: z.number().int().min(2),
          timeWindowCode: TimeWindowCodeSchema,
        })
        .strict(),
    })
    .strict(),
  z
    .object({
      evidenceId: EvidenceIdSchema,
      factCode: z.literal("GROUP_SHARED_AFFINITY"),
      factDetail: z
        .object({
          sharedInterestTag: InterestTagSchema,
          consentedMemberCount: z.number().int().min(1),
        })
        .strict(),
    })
    .strict(),
  z
    .object({
      evidenceId: EvidenceIdSchema,
      factCode: z.literal("RELATIONSHIP_MAINTENANCE_DUE"),
      factDetail: z
        .object({
          daysBucket: z.enum(["over_21_days", "over_45_days"]),
        })
        .strict(),
    })
    .strict(),
]);
export type EvidenceItemDTO = z.infer<typeof EvidenceItemDTOSchema>;

// ============================================================================
// 3. Stage 1 — PlannerContextDTO (Outbound Pseudonymized Payload to LLM)
// ============================================================================

export const NOVELTY_BUCKETS = ["familiar", "stretch"] as const;
export const NoveltyBucketSchema = z.enum(NOVELTY_BUCKETS);
export type NoveltyBucket = z.infer<typeof NoveltyBucketSchema>;

export const OptionTokenSchema = z
  .string()
  .regex(/^opt_[1-8]$/, "optionToken deve avere formato opt_1..opt_8");

export const ExistingEventSignalsSchema = z
  .object({
    spotsRemaining: z.number().int().min(1),
    maxParticipants: z.number().int().min(2).max(50),
    totalJoinedCount: z.number().int().min(0),
    newPeopleCount: z.number().int().min(0),
    familiarConnectionsCount: z.number().int().min(0),
    accessibilityTags: z.array(AccessibilityTagSchema),
    hasDailyQuestionMatch: z.boolean(),
  })
  .strict();
export type ExistingEventSignals = z.infer<typeof ExistingEventSignalsSchema>;

export const DiscoverablePersonSignalsSchema = z
  .object({
    sharedInterestTags: z.array(InterestTagSchema),
    affineInterestTags: z.array(InterestTagSchema),
    overlappingSlotCount: z.number().int().min(0),
    mutualConnectionsCount: z.number().int().min(0),
    sharedPastEventsCount: z.number().int().min(0),
    ageRangeCode: AgeRangeSchema,
  })
  .strict();
export type DiscoverablePersonSignals = z.infer<
  typeof DiscoverablePersonSignalsSchema
>;

export const NeighborActivityBundleSignalsSchema = z
  .object({
    invitedCount: z.number().int().min(1).max(4),
    totalGroupSize: z.number().int().min(2).max(5),
    confirmedSlotCompatibleCount: z.number().int().min(0),
    unknownAvailabilityCount: z.number().int().min(0),
    consentedInterestCount: z.number().int().min(0),
    sharedInterestTags: z.array(InterestTagSchema),
    accessibilityTags: z.array(AccessibilityTagSchema),
    createsNewEvent: z.boolean(),
    hasQuietConnectionIncluded: z.boolean(),
  })
  .strict();
export type NeighborActivityBundleSignals = z.infer<
  typeof NeighborActivityBundleSignalsSchema
>;

const CandidateOptionBaseFields = {
  optionToken: OptionTokenSchema,
  noveltyBucket: NoveltyBucketSchema,
  engineScore: z.number().min(0).max(1),
  engineRank: z.number().int().min(1).max(8),
  zoneProximity: ZoneProximitySchema,
  evidence: z.array(EvidenceItemDTOSchema).min(1),
};

export const CandidateOptionSchema = z.discriminatedUnion("optionType", [
  z
    .object({
      ...CandidateOptionBaseFields,
      optionType: z.literal("existing_event"),
      categoryTag: InterestTagSchema,
      timeWindowCode: TimeWindowCodeSchema,
      optionSignals: ExistingEventSignalsSchema,
    })
    .strict(),
  z
    .object({
      ...CandidateOptionBaseFields,
      optionType: z.literal("discoverable_person"),
      categoryTag: InterestTagSchema.optional(),
      timeWindowCode: TimeWindowCodeSchema.optional(),
      optionSignals: DiscoverablePersonSignalsSchema,
    })
    .strict(),
  z
    .object({
      ...CandidateOptionBaseFields,
      optionType: z.literal("neighbor_activity_bundle"),
      categoryTag: InterestTagSchema,
      timeWindowCode: TimeWindowCodeSchema,
      optionSignals: NeighborActivityBundleSignalsSchema,
    })
    .strict(),
]);
export type CandidateOption = z.infer<typeof CandidateOptionSchema>;

export const DATA_SUFFICIENCY_LEVELS = [
  "sufficient",
  "limited",
  "cold_start",
] as const;
export const DataSufficiencySchema = z.enum(DATA_SUFFICIENCY_LEVELS);
export type DataSufficiency = z.infer<typeof DataSufficiencySchema>;

export const PlannerUserProfileSummarySchema = z
  .object({
    noveltyPreference: NoveltyPreferenceSchema,
    socialActivityPace: SocialActivityPaceSchema,
    dataSufficiency: DataSufficiencySchema,
    recentDeclineCount: z.number().int().min(0),
    topInterests: z.array(
      z
        .object({
          tag: InterestTagSchema,
          weight: z.number().min(0).max(1),
          boostedByDailyQuestion: z.boolean(),
        })
        .strict(),
    ),
    recentActivityCategories: z.array(
      z
        .object({
          tag: InterestTagSchema,
          count: z.number().int().min(0),
        })
        .strict(),
    ),
  })
  .strict();
export type PlannerUserProfileSummary = z.infer<
  typeof PlannerUserProfileSummarySchema
>;

export const PlannerContextDTOSchema = z
  .object({
    contextId: z.string().regex(/^ctx_[a-zA-Z0-9_-]+$/),
    objective: UserSocialObjectiveSchema,
    principles: SocialDecisionPrinciplesSchema,
    userProfileSummary: PlannerUserProfileSummarySchema,
    feasibleOptions: z.array(CandidateOptionSchema).max(8),
  })
  .strict();
export type PlannerContextDTO = z.infer<typeof PlannerContextDTOSchema>;

// ============================================================================
// 4. Server-Only Envelope (NEVER Sent to LLM)
// ============================================================================

export const SuggestedParticipantDTOSchema = z
  .object({
    userId: z.string().min(1),
    displayName: z.string().min(1).max(80),
    neighborhood: NeighborhoodSchema,
    availabilityStatus: z.enum(["compatible", "unknown"]),
  })
  .strict();
export type SuggestedParticipantDTO = z.infer<
  typeof SuggestedParticipantDTOSchema
>;

export const NeighborActivityDraftDTOSchema = z
  .object({
    title: z.string().min(4).max(100),
    description: z.string().min(10).max(800),
    categoryTag: InterestTagSchema,
    venueId: PublicVenueIdSchema,
    neighborhood: NeighborhoodSchema,
    venueName: z.string().min(3).max(120),
    locationLabel: z.string().min(3).max(140),
    publicLatitude: PublicLatitudeSchema,
    publicLongitude: PublicLongitudeSchema,
    startsAt: IsoTimestampSchema,
    endsAt: IsoTimestampSchema,
    maxParticipants: z.number().int().min(2).max(50),
    accessibilityTags: z.array(AccessibilityTagSchema),
    suggestedParticipants: z.array(SuggestedParticipantDTOSchema).min(1).max(4),
    availabilitySummaryIt: z.string().min(1).max(240),
  })
  .strict();
export type NeighborActivityDraftDTO = z.infer<
  typeof NeighborActivityDraftDTOSchema
>;

/**
 * Server-only per-participant consent & availability snapshot captured at
 * proposal generation time so confirmation revalidates live DB state.
 * Never sent to the LLM or returned to the client.
 */
export const ParticipantRevalidationSnapshotSchema = z
  .object({
    userId: z.string().min(1),
    expectedAvailabilityStatus: z.enum(["compatible", "unknown"]),
    reliedOnInterestConsent: z.boolean(),
    reliedOnAvailabilityConsent: z.boolean(),
  })
  .strict();
export type ParticipantRevalidationSnapshot = z.infer<
  typeof ParticipantRevalidationSnapshotSchema
>;

export const ServerHydrationTargetSchema = z.discriminatedUnion("targetType", [
  z
    .object({
      targetType: z.literal("existing_event"),
      eventId: z.string().min(1),
      event: EventSummaryDTOSchema,
    })
    .strict(),
  z
    .object({
      targetType: z.literal("discoverable_person"),
      targetUserId: z.string().min(1),
      person: DiscoverablePersonDTOSchema,
    })
    .strict(),
  z
    .object({
      targetType: z.literal("neighbor_activity_draft"),
      draftId: z.string().min(1),
      timeWindowCode: TimeWindowCodeSchema,
      participantRevalidationSnapshots: z
        .array(ParticipantRevalidationSnapshotSchema)
        .min(1)
        .max(4),
      activityDraft: NeighborActivityDraftDTOSchema,
    })
    .strict(),
]);
export type ServerHydrationTarget = z.infer<typeof ServerHydrationTargetSchema>;

export const EMPTY_REASON_CODES = [
  "NO_UPCOMING_EVENTS",
  "NO_DISCOVERABLE_PEOPLE",
  "NO_CONSENTED_NEIGHBORS",
  "NO_COMPATIBLE_TIME_SLOTS",
  "CONSTRAINTS_TOO_NARROW",
] as const;
export const EmptyReasonCodeSchema = z.enum(EMPTY_REASON_CODES);
export type EmptyReasonCode = z.infer<typeof EmptyReasonCodeSchema>;

export const ServerPlanningEnvelopeSchema = z
  .object({
    envelopeId: z.string().regex(/^ctx_[a-zA-Z0-9_-]+$/),
    sessionUserId: z.string().min(1),
    createdAt: IsoTimestampSchema,
    expiresAt: IsoTimestampSchema,
    stateFingerprint: z.string().min(8),
    plannerContext: PlannerContextDTOSchema,
    pseudonymMap: z.record(OptionTokenSchema, ServerHydrationTargetSchema),
    emptyReasonCode: EmptyReasonCodeSchema.optional(),
  })
  .strict();
export type ServerPlanningEnvelope = z.infer<
  typeof ServerPlanningEnvelopeSchema
>;

// ============================================================================
// 5. Stage 2 — LLMDecisionDTO (Closed-World Output from LLM or Fallback)
//    Note: `confidence` and free-form prose are STRICTLY PROHIBITED.
// ============================================================================

export const BALANCE_GOAL_CODES = [
  "MAINTAIN_RELATIONSHIPS",
  "EXPAND_SOCIAL_CIRCLE",
  "GENTLE_NOVELTY",
  "GROUP_HARMONY",
  "COMFORT_AND_FAMILIARITY",
  "COLD_START_WELCOMING",
] as const;
export const BalanceGoalCodeSchema = z.enum(BALANCE_GOAL_CODES);
export type BalanceGoalCode = z.infer<typeof BalanceGoalCodeSchema>;

export const OVERRIDE_TOP_RANK_REASONS = [
  "NONE_TOP_RANK",
  "DAILY_QUESTION_PRIORITY",
  "BETTER_NOVELTY_BALANCE",
  "AVOID_ROUTINE_CLIQUE",
  "STRONGER_GROUP_HARMONY",
  "RELATIONSHIP_CONTINUITY_PRIORITY",
  "LOWER_SOCIAL_PRESSURE_FIT",
] as const;
export const OverrideTopRankReasonSchema = z.enum(OVERRIDE_TOP_RANK_REASONS);
export type OverrideTopRankReason = z.infer<typeof OverrideTopRankReasonSchema>;

export const LLMDecisionSelectionSchema = z
  .object({
    optionToken: OptionTokenSchema,
    citedEvidenceIds: z
      .array(EvidenceIdSchema)
      .min(1)
      .max(3)
      .refine((ids) => new Set(ids).size === ids.length, {
        message: "citedEvidenceIds non può contenere duplicati.",
      }),
    balanceGoal: BalanceGoalCodeSchema,
    overrideTopRankReason: OverrideTopRankReasonSchema,
  })
  .strict();
export type LLMDecisionSelection = z.infer<typeof LLMDecisionSelectionSchema>;

export const LLMDecisionDTOSchema = z
  .object({
    overallBalanceGoal: BalanceGoalCodeSchema,
    selections: z
      .array(LLMDecisionSelectionSchema)
      .min(1)
      .max(5)
      .refine(
        (items) =>
          new Set(items.map((item) => item.optionToken)).size === items.length,
        {
          message: "selections non può contenere optionToken duplicati.",
        },
      ),
  })
  .strict();
export type LLMDecisionDTO = z.infer<typeof LLMDecisionDTOSchema>;

// ============================================================================
// 6. Stage 3 — OrganizationPlanDTO (Validated & Hydrated Response to UI)
// ============================================================================

export const DECISION_SOURCES = [
  "llm_organizer",
  "deterministic_fallback",
  "not_applicable_empty",
] as const;
export const DecisionSourceSchema = z.enum(DECISION_SOURCES);
export type DecisionSource = z.infer<typeof DecisionSourceSchema>;

export const FALLBACK_REASON_CODES = [
  "PROVIDER_UNCONFIGURED",
  "PROVIDER_TIMEOUT",
  "PROVIDER_ERROR",
  "VALIDATION_REJECTED",
] as const;
export const FallbackReasonCodeSchema = z.enum(FALLBACK_REASON_CODES);
export type FallbackReasonCode = z.infer<typeof FallbackReasonCodeSchema>;

export const CONFIRMATION_ACTIONS = [
  "join_event",
  "request_connection",
  "create_and_invite_event",
] as const;
export const ConfirmationActionSchema = z.enum(CONFIRMATION_ACTIONS);
export type ConfirmationAction = z.infer<typeof ConfirmationActionSchema>;

const HydratedProposalBaseFields = {
  proposalId: z.string().min(1),
  engineRank: z.number().int().min(1).max(8),
  noveltyBucket: NoveltyBucketSchema,
  balanceGoal: BalanceGoalCodeSchema,
  overrideTopRankReason: OverrideTopRankReasonSchema,
  citedEvidenceIds: z.array(EvidenceIdSchema).min(1).max(3),
  reasonsIt: z.array(z.string().min(1)).min(1).max(3),
};

export const HydratedProposalDTOSchema = z.discriminatedUnion("proposalType", [
  z
    .object({
      ...HydratedProposalBaseFields,
      proposalType: z.literal("existing_event"),
      requiresConfirmationAction: z.literal("join_event"),
      event: EventSummaryDTOSchema,
    })
    .strict(),
  z
    .object({
      ...HydratedProposalBaseFields,
      proposalType: z.literal("discoverable_person"),
      requiresConfirmationAction: z.literal("request_connection"),
      person: DiscoverablePersonDTOSchema,
    })
    .strict(),
  z
    .object({
      ...HydratedProposalBaseFields,
      proposalType: z.literal("neighbor_activity_draft"),
      requiresConfirmationAction: z.literal("create_and_invite_event"),
      activityDraft: NeighborActivityDraftDTOSchema,
    })
    .strict(),
]);
export type HydratedProposalDTO = z.infer<typeof HydratedProposalDTOSchema>;

export const OrganizationPlanDTOSchema = z
  .object({
    status: z.enum(["proposals_ready", "no_feasible_options"]),
    objectiveType: ObjectiveTypeSchema,
    decisionSource: DecisionSourceSchema,
    fallbackReasonCode: FallbackReasonCodeSchema.optional(),
    emptyReasonCode: EmptyReasonCodeSchema.optional(),
    adaptedFromDailyQuestion: z.boolean(),
    dataSufficiency: DataSufficiencySchema,
    generatedAt: IsoTimestampSchema,
    proposalExpiresAt: IsoTimestampSchema,
    stateFingerprint: z.string().min(8),
    overallStrategyIt: z.string().min(1),
    proposals: z.array(HydratedProposalDTOSchema).max(5),
  })
  .strict()
  .superRefine((plan, ctx) => {
    if (plan.status === "no_feasible_options") {
      if (plan.proposals.length !== 0) {
        ctx.addIssue({
          code: "custom",
          path: ["proposals"],
          message:
            "Quando status è no_feasible_options, proposals deve essere vuoto.",
        });
      }
      if (plan.decisionSource !== "not_applicable_empty") {
        ctx.addIssue({
          code: "custom",
          path: ["decisionSource"],
          message:
            "Quando status è no_feasible_options, decisionSource deve essere not_applicable_empty.",
        });
      }
      if (!plan.emptyReasonCode) {
        ctx.addIssue({
          code: "custom",
          path: ["emptyReasonCode"],
          message:
            "Quando status è no_feasible_options, emptyReasonCode è obbligatorio.",
        });
      }
    } else {
      if (plan.proposals.length === 0) {
        ctx.addIssue({
          code: "custom",
          path: ["proposals"],
          message:
            "Quando status è proposals_ready, deve esserci almeno una proposta.",
        });
      }
      if (
        plan.decisionSource === "deterministic_fallback" &&
        !plan.fallbackReasonCode
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["fallbackReasonCode"],
          message:
            "Quando decisionSource è deterministic_fallback, fallbackReasonCode è obbligatorio.",
        });
      }
    }
  });
export type OrganizationPlanDTO = z.infer<typeof OrganizationPlanDTOSchema>;

// ============================================================================
// 7. Stage 4 — Explicit AI Proposal Confirmation & Persistence Contracts
//    Endpoint: POST /api/planner/proposals/:proposalId/confirm
// ============================================================================

/**
 * HTTP request body for POST /api/planner/proposals/:proposalId/confirm.
 * Clients cannot supply authoritative targets, venues, coordinates, or invitees;
 * authoritative proposal data is always resolved server-side by `proposalId`.
 * Optional `stateFingerprint` compares the proposal version shown to the user
 * against the persisted proposal record (`409 PROPOSAL_STALE` on mismatch).
 */
export const ConfirmProposalBodySchema = z
  .object({
    stateFingerprint: z.string().min(8).optional(),
  })
  .strict();
export type ConfirmProposalBody = z.infer<typeof ConfirmProposalBodySchema>;

/**
 * Service-layer confirmation input assembled from path `:proposalId` and body.
 */
export const ConfirmProposalRequestSchema = z
  .object({
    proposalId: z.string().min(1),
    stateFingerprint: z.string().min(8).optional(),
  })
  .strict();
export type ConfirmProposalRequest = z.infer<
  typeof ConfirmProposalRequestSchema
>;

const ConfirmProposalResponseBaseFields = {
  proposalId: z.string().min(1),
  status: z.literal("confirmed"),
  confirmedAt: IsoTimestampSchema,
  idempotentReplay: z.boolean(),
};

/**
 * Uniform HTTP 200 response for POST /api/planner/proposals/:proposalId/confirm.
 * Repeated or concurrent confirmations return the same authoritative outcome
 * with `idempotentReplay: true` and zero duplicate domain records.
 */
export const ConfirmProposalResponseSchema = z.discriminatedUnion("action", [
  z
    .object({
      ...ConfirmProposalResponseBaseFields,
      action: z.literal("join_event"),
      participation: EventParticipationResponseSchema,
    })
    .strict(),
  z
    .object({
      ...ConfirmProposalResponseBaseFields,
      action: z.literal("request_connection"),
      connectionRequest: RequestConnectionResponseSchema,
    })
    .strict(),
  z
    .object({
      ...ConfirmProposalResponseBaseFields,
      action: z.literal("create_and_invite_event"),
      createdEvent: CreateEventResponseSchema,
      invitations: z.array(EventInvitationDTOSchema).min(1).max(4),
    })
    .strict(),
]);
export type ConfirmProposalResponse = z.infer<
  typeof ConfirmProposalResponseSchema
>;

/**
 * Authoritative server-only execution target persisted alongside a non-binding
 * pending proposal in `planner_proposals`. Never accepted from client input and
 * never directly executed by the LLM.
 */
export const PersistableProposalTargetSchema = z.discriminatedUnion("action", [
  z
    .object({
      action: z.literal("join_event"),
      eventId: z.string().min(1),
    })
    .strict(),
  z
    .object({
      action: z.literal("request_connection"),
      targetUserId: z.string().min(1),
    })
    .strict(),
  z
    .object({
      action: z.literal("create_and_invite_event"),
      venueId: PublicVenueIdSchema,
      title: z.string().min(4).max(100),
      description: z.string().min(10).max(800),
      categoryTag: InterestTagSchema,
      startsAt: IsoTimestampSchema,
      endsAt: IsoTimestampSchema,
      timeWindowCode: TimeWindowCodeSchema,
      maxParticipants: z.number().int().min(2).max(50),
      accessibilityTags: z.array(AccessibilityTagSchema),
      participantSnapshots: z
        .array(ParticipantRevalidationSnapshotSchema)
        .min(1)
        .max(4),
    })
    .strict(),
]);
export type PersistableProposalTarget = z.infer<
  typeof PersistableProposalTargetSchema
>;

export const PersistableProposalRecordSchema = z
  .object({
    proposalId: z.string().min(1),
    envelopeId: z.string().regex(/^ctx_[a-zA-Z0-9_-]+$/),
    ownerUserId: z.string().min(1),
    objectiveType: ObjectiveTypeSchema,
    proposalType: z.enum([
      "existing_event",
      "discoverable_person",
      "neighbor_activity_draft",
    ]),
    requiresConfirmationAction: ConfirmationActionSchema,
    stateFingerprint: z.string().min(8),
    createdAt: IsoTimestampSchema,
    expiresAt: IsoTimestampSchema,
    authoritativeTarget: PersistableProposalTargetSchema,
  })
  .strict()
  .superRefine((record, ctx) => {
    if (record.requiresConfirmationAction !== record.authoritativeTarget.action) {
      ctx.addIssue({
        code: "custom",
        path: ["authoritativeTarget", "action"],
        message:
          "authoritativeTarget.action deve corrispondere a requiresConfirmationAction.",
      });
    }
    const expectedActionByType = {
      existing_event: "join_event",
      discoverable_person: "request_connection",
      neighbor_activity_draft: "create_and_invite_event",
    } as const;
    if (
      record.requiresConfirmationAction !==
      expectedActionByType[record.proposalType]
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["requiresConfirmationAction"],
        message: "requiresConfirmationAction non è coerente con proposalType.",
      });
    }
    if (Date.parse(record.expiresAt) <= Date.parse(record.createdAt)) {
      ctx.addIssue({
        code: "custom",
        path: ["expiresAt"],
        message: "expiresAt deve essere successivo a createdAt.",
      });
    }
  });
export type PersistableProposalRecord = z.infer<
  typeof PersistableProposalRecordSchema
>;

/**
 * Cross-layer service port implemented by Developer 2 (Codex) and called by
 * Developer 1's (Gemini) planner HTTP routes (`organize` and `confirm`).
 *
 * - `savePendingProposals`: persists non-binding TTL proposal snapshots bound to
 *   `ownerUserId` without mutating any domain tables (`events`,
 *   `event_participations`, `event_invitations`, `social_relationships`).
 * - `confirmProposal`: executes inside a single `BEGIN IMMEDIATE` SQLite
 *   transaction, enforcing ownership, repeated/concurrent idempotency,
 *   expiration (`409 PROPOSAL_EXPIRED`), optional `stateFingerprint` version
 *   comparison (`409 PROPOSAL_STALE`), and live database revalidation of
 *   permissions, consent, availability, accessibility, timing, canonical public
 *   venue, and capacity. Invitees always receive `pending` invitations and must
 *   accept independently.
 */
export interface PlannerProposalService {
  savePendingProposals(
    records: readonly PersistableProposalRecord[],
  ): void | Promise<void>;
  confirmProposal(
    sessionUserId: string,
    request: ConfirmProposalRequest,
  ): ConfirmProposalResponse | Promise<ConfirmProposalResponse>;
}
