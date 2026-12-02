import { z } from "zod";
import { createApiEnvelopeSchema } from "./errors";
import {
  AccessibilityTagSchema,
  AgeRangeSchema,
  InterestTagSchema,
  IsoDateSchema,
  IsoTimestampSchema,
  NeighborhoodSchema,
  NoveltyPreferenceSchema,
  PublicLatitudeSchema,
  PublicLongitudeSchema,
  PublicVenueIdSchema,
  SocialActivityPaceSchema,
} from "./taxonomy";

/**
 * Canonical caregiver permission scopes controlled exclusively by the senior.
 * Every scope defaults to `false` (explicit opt-in) and is enforced server-side.
 */
export const CAREGIVER_PERMISSION_SCOPES = [
  "senior_summary",
  "connections_count",
  "upcoming_activities",
  "activity_history",
  "interests",
  "synthetic_steps",
  "recorded_activity_index",
  "synthetic_location",
] as const;

export const CaregiverPermissionScopeSchema = z.enum(
  CAREGIVER_PERMISSION_SCOPES,
);
export type CaregiverPermissionScope = z.infer<
  typeof CaregiverPermissionScopeSchema
>;

export const CAREGIVER_PERMISSION_SCOPE_LABELS_IT: Record<
  CaregiverPermissionScope,
  string
> = {
  senior_summary: "Riepilogo profilo",
  connections_count: "Numero di conoscenze",
  upcoming_activities: "Attività in programma",
  activity_history: "Storico attività",
  interests: "Interessi e preferenze",
  synthetic_steps: "Passi giornalieri (dato sintetico demo)",
  recorded_activity_index: "Indicatore attività sociale registrata",
  synthetic_location: "Zona approssimativa (dato sintetico demo)",
};

export const CAREGIVER_RELATIONSHIP_STATUSES = ["active", "revoked"] as const;
export const CaregiverRelationshipStatusSchema = z.enum(
  CAREGIVER_RELATIONSHIP_STATUSES,
);
export type CaregiverRelationshipStatus = z.infer<
  typeof CaregiverRelationshipStatusSchema
>;

export const CaregiverGrantsMapSchema = z
  .object({
    senior_summary: z.boolean(),
    connections_count: z.boolean(),
    upcoming_activities: z.boolean(),
    activity_history: z.boolean(),
    interests: z.boolean(),
    synthetic_steps: z.boolean(),
    recorded_activity_index: z.boolean(),
    synthetic_location: z.boolean(),
  })
  .strict();
export type CaregiverGrantsMap = z.infer<typeof CaregiverGrantsMapSchema>;

export const CAREGIVER_DEFAULT_GRANTS: Readonly<CaregiverGrantsMap> = {
  senior_summary: false,
  connections_count: false,
  upcoming_activities: false,
  activity_history: false,
  interests: false,
  synthetic_steps: false,
  recorded_activity_index: false,
  synthetic_location: false,
};

/**
 * Deterministic calendar and sufficiency rules for the recorded social activity
 * indicator (`recorded_activity_index`).
 */
export const RECORDED_ACTIVITY_TIMEZONE = "Europe/Rome" as const;
export const RECORDED_ACTIVITY_WINDOW_DAYS = 28 as const;
export const RECORDED_ACTIVITY_MIN_DISTINCT_DAYS = 3 as const;

export const CAREGIVER_NON_CLINICAL_DISCLAIMER_IT =
  "Indicatore non clinico basato solo sulle presenze confermate registrate su Vicini negli ultimi 28 giorni: non rappresenta una valutazione medica o psicologica.";

export const PROTECTED_SECTION_STATUSES = [
  "not_shared",
  "insufficient_data",
  "available",
] as const;
export const ProtectedSectionStatusSchema = z.enum(PROTECTED_SECTION_STATUSES);
export type ProtectedSectionStatus = z.infer<
  typeof ProtectedSectionStatusSchema
>;

export const ProtectedSectionNotSharedSchema = z
  .object({
    status: z.literal("not_shared"),
    reasonIt: z.string().min(1).max(240),
  })
  .strict();
export type ProtectedSectionNotShared = z.infer<
  typeof ProtectedSectionNotSharedSchema
>;

export const ProtectedSectionInsufficientDataSchema = z
  .object({
    status: z.literal("insufficient_data"),
    reasonIt: z.string().min(1).max(240),
  })
  .strict();
export type ProtectedSectionInsufficientData = z.infer<
  typeof ProtectedSectionInsufficientDataSchema
>;

/**
 * Discriminated union wrapping every permission-gated caregiver summary section.
 * Enforces explicit separation between ungranted scopes (`not_shared`),
 * insufficient recorded data (`insufficient_data`), and authorized data (`available`).
 */
export function createProtectedSectionSchema<T extends z.ZodTypeAny>(
  dataSchema: T,
) {
  return z.discriminatedUnion("status", [
    ProtectedSectionNotSharedSchema,
    ProtectedSectionInsufficientDataSchema,
    z
      .object({
        status: z.literal("available"),
        data: dataSchema,
      })
      .strict(),
  ]);
}

export type ProtectedSection<T> =
  | ProtectedSectionNotShared
  | ProtectedSectionInsufficientData
  | {
      status: "available";
      data: T;
    };

/**
 * Explicit synthetic provenance metadata required for demo-only steps and
 * approximate location sections. Never represents real wearable or live GPS feeds.
 */
export const SYNTHETIC_DATA_SOURCES = ["synthetic_demo_fixture"] as const;
export const SyntheticDataSourceSchema = z.enum(SYNTHETIC_DATA_SOURCES);
export type SyntheticDataSource = z.infer<typeof SyntheticDataSourceSchema>;

export const SyntheticSourceMetadataSchema = z
  .object({
    isSynthetic: z.literal(true),
    source: SyntheticDataSourceSchema,
    labelIt: z.string().min(1).max(140),
    disclaimerIt: z.string().min(1).max(240),
  })
  .strict();
export type SyntheticSourceMetadata = z.infer<
  typeof SyntheticSourceMetadataSchema
>;

/**
 * Section 1 (`senior_summary`): Authorized profile summary of the senior only.
 * Never exposes email, residential address, or third-party senior PII.
 */
export const CaregiverSeniorSummaryDTOSchema = z
  .object({
    seniorId: z.string().min(1),
    displayName: z.string().min(1).max(80),
    ageRange: AgeRangeSchema,
    neighborhood: NeighborhoodSchema,
    timezone: z.string().min(1).default(RECORDED_ACTIVITY_TIMEZONE),
    socialActivityPace: SocialActivityPaceSchema,
    noveltyPreference: NoveltyPreferenceSchema,
    requiresStepFreeAccess: z.boolean(),
    bioIt: z.string().max(240),
    updatedAt: IsoTimestampSchema,
  })
  .strict();
export type CaregiverSeniorSummaryDTO = z.infer<
  typeof CaregiverSeniorSummaryDTOSchema
>;

/**
 * Section 2 (`connections_count`): Aggregate count only.
 * Enforces the third-party privacy wall (zero names or IDs of other seniors).
 */
export const CaregiverConnectionsCountDTOSchema = z
  .object({
    acceptedConnectionsCount: z.number().int().min(0),
    computedAt: IsoTimestampSchema,
  })
  .strict();
export type CaregiverConnectionsCountDTO = z.infer<
  typeof CaregiverConnectionsCountDTOSchema
>;

export const CAREGIVER_ACTIVITY_PARTICIPATION_STATUSES = [
  "joined",
  "attended",
] as const;
export const CaregiverActivityParticipationStatusSchema = z.enum(
  CAREGIVER_ACTIVITY_PARTICIPATION_STATUSES,
);
export type CaregiverActivityParticipationStatus = z.infer<
  typeof CaregiverActivityParticipationStatusSchema
>;

/**
 * Privacy-filtered event item shared with an authorized caregiver.
 * Public civic venues only; excludes organizer names and attendee lists.
 */
export const CaregiverActivityItemDTOSchema = z
  .object({
    eventId: z.string().min(1),
    title: z.string().min(4).max(100),
    categoryTag: InterestTagSchema,
    venueId: PublicVenueIdSchema,
    neighborhood: NeighborhoodSchema,
    venueName: z.string().min(3).max(120),
    locationLabel: z.string().min(3).max(140),
    startsAt: IsoTimestampSchema,
    endsAt: IsoTimestampSchema,
    accessibilityTags: z.array(AccessibilityTagSchema),
    participationStatus: CaregiverActivityParticipationStatusSchema,
  })
  .strict();
export type CaregiverActivityItemDTO = z.infer<
  typeof CaregiverActivityItemDTOSchema
>;

/**
 * Section 3 (`upcoming_activities`): Senior's upcoming joined public activities.
 */
export const CaregiverUpcomingActivitiesDTOSchema = z
  .object({
    totalCount: z.number().int().min(0),
    items: z.array(CaregiverActivityItemDTOSchema),
  })
  .strict();
export type CaregiverUpcomingActivitiesDTO = z.infer<
  typeof CaregiverUpcomingActivitiesDTOSchema
>;

/**
 * Section 4 (`activity_history`): Past activity log within the `Europe/Rome`
 * calendar window, clearly distinguishing `attended` vs `joined`.
 */
export const CaregiverActivityHistoryDTOSchema = z
  .object({
    timezone: z.literal(RECORDED_ACTIVITY_TIMEZONE),
    windowDays: z.number().int().min(1).max(365),
    windowStartDate: IsoDateSchema,
    windowEndDate: IsoDateSchema,
    totalCount: z.number().int().min(0),
    items: z.array(CaregiverActivityItemDTOSchema),
  })
  .strict()
  .superRefine((val, ctx) => {
    if (val.windowStartDate > val.windowEndDate) {
      ctx.addIssue({
        code: "custom",
        path: ["windowStartDate"],
        message:
          "windowStartDate deve essere precedente o uguale a windowEndDate.",
      });
    }
  });
export type CaregiverActivityHistoryDTO = z.infer<
  typeof CaregiverActivityHistoryDTOSchema
>;

/**
 * Section 5 (`interests`): Explicit interests and high-level social preferences.
 */
export const CaregiverInterestsDTOSchema = z
  .object({
    explicitInterests: z.array(InterestTagSchema).max(8),
    noveltyPreference: NoveltyPreferenceSchema,
    socialActivityPace: SocialActivityPaceSchema,
    updatedAt: IsoTimestampSchema,
  })
  .strict();
export type CaregiverInterestsDTO = z.infer<typeof CaregiverInterestsDTOSchema>;

/**
 * Section 6 (`synthetic_steps`): Demo-only synthetic step data with mandatory
 * explicit synthetic source metadata.
 */
export const CaregiverSyntheticDailyStepsDTOSchema = z
  .object({
    date: IsoDateSchema,
    steps: z.number().int().min(0).max(100000),
  })
  .strict();
export type CaregiverSyntheticDailyStepsDTO = z.infer<
  typeof CaregiverSyntheticDailyStepsDTOSchema
>;

export const CaregiverSyntheticStepsDTOSchema = z
  .object({
    timezone: z.literal(RECORDED_ACTIVITY_TIMEZONE),
    referenceDate: IsoDateSchema,
    todaySteps: z.number().int().min(0).max(100000),
    trailing7DayAverageSteps: z.number().int().min(0).max(100000),
    dailySeries: z.array(CaregiverSyntheticDailyStepsDTOSchema).min(1).max(28),
    recordedAt: IsoTimestampSchema,
    sourceMeta: SyntheticSourceMetadataSchema,
  })
  .strict();
export type CaregiverSyntheticStepsDTO = z.infer<
  typeof CaregiverSyntheticStepsDTOSchema
>;

/**
 * Section 7 (`recorded_activity_index`): Deterministic non-clinical recorded
 * social activity indicator.
 *
 * Calculation rules:
 * - Counts distinct events with explicitly confirmed attendance (`attended`) only.
 * - Never counts enrollment (`joined`) or invitation acceptance as attendance.
 * - Rolling 28-day reference period using `Europe/Rome` calendar boundaries.
 * - Requires at least 3 distinct recorded attendance days; otherwise the
 *   enclosing `ProtectedSection` MUST return `status: "insufficient_data"`.
 * - Prohibits arbitrary 0-100 scores and clinical/psychological inferences.
 */
export const RECORDED_ACTIVITY_BANDS = [
  "low_recorded_activity",
  "moderate_recorded_activity",
  "higher_recorded_activity",
] as const;
export const RecordedActivityBandSchema = z.enum(RECORDED_ACTIVITY_BANDS);
export type RecordedActivityBand = z.infer<typeof RecordedActivityBandSchema>;

export const RECORDED_ACTIVITY_BAND_LABELS_IT: Record<
  RecordedActivityBand,
  string
> = {
  low_recorded_activity:
    "Attività registrata su Vicini più bassa del solito",
  moderate_recorded_activity: "Attività registrata su Vicini nella media",
  higher_recorded_activity:
    "Attività registrata su Vicini più alta del solito",
};

function isoDateDiffDays(startDate: string, endDate: string): number {
  const startMs = Date.parse(`${startDate}T00:00:00Z`);
  const endMs = Date.parse(`${endDate}T00:00:00Z`);
  return Math.round((endMs - startMs) / (24 * 60 * 60 * 1000));
}

export const CaregiverRecordedActivityIndexDTOSchema = z
  .object({
    timezone: z.literal(RECORDED_ACTIVITY_TIMEZONE),
    windowDays: z.literal(RECORDED_ACTIVITY_WINDOW_DAYS),
    windowStartDate: IsoDateSchema,
    windowEndDate: IsoDateSchema,
    minimumRequiredDays: z.literal(RECORDED_ACTIVITY_MIN_DISTINCT_DAYS),
    confirmedAttendedEventsCount: z
      .number()
      .int()
      .min(RECORDED_ACTIVITY_MIN_DISTINCT_DAYS),
    distinctAttendanceDaysCount: z
      .number()
      .int()
      .min(RECORDED_ACTIVITY_MIN_DISTINCT_DAYS)
      .max(RECORDED_ACTIVITY_WINDOW_DAYS),
    countedParticipationStatus: z.literal("attended"),
    band: RecordedActivityBandSchema,
    labelIt: z.string().min(1).max(160),
    nonClinicalDisclaimerIt: z.string().min(1).max(300),
    computedAt: IsoTimestampSchema,
  })
  .strict()
  .superRefine((val, ctx) => {
    if (val.confirmedAttendedEventsCount < val.distinctAttendanceDaysCount) {
      ctx.addIssue({
        code: "custom",
        path: ["confirmedAttendedEventsCount"],
        message:
          "confirmedAttendedEventsCount non può essere inferiore a distinctAttendanceDaysCount.",
      });
    }
    const diffDays = isoDateDiffDays(val.windowStartDate, val.windowEndDate);
    if (diffDays < 0 || diffDays > RECORDED_ACTIVITY_WINDOW_DAYS) {
      ctx.addIssue({
        code: "custom",
        path: ["windowStartDate"],
        message:
          "L'intervallo windowStartDate..windowEndDate deve rientrare nel periodo mobile di 28 giorni.",
      });
    }
  });
export type CaregiverRecordedActivityIndexDTO = z.infer<
  typeof CaregiverRecordedActivityIndexDTOSchema
>;

/**
 * Section 8 (`synthetic_location`): Demo-only synthetic coarse area / public
 * venue indicator with mandatory explicit synthetic source metadata.
 * Never exposes residential addresses or real live GPS tracking.
 */
export const CaregiverSyntheticLocationDTOSchema = z
  .object({
    neighborhood: NeighborhoodSchema,
    approximateAreaLabelIt: z.string().min(3).max(140),
    publicVenueId: PublicVenueIdSchema.nullable(),
    publicLatitude: PublicLatitudeSchema,
    publicLongitude: PublicLongitudeSchema,
    observedAt: IsoTimestampSchema,
    sourceMeta: SyntheticSourceMetadataSchema,
  })
  .strict();
export type CaregiverSyntheticLocationDTO = z.infer<
  typeof CaregiverSyntheticLocationDTOSchema
>;

/**
 * `GET /api/caregiver/summary/:seniorId`
 */
export const CaregiverSummaryParamsSchema = z
  .object({
    seniorId: z.string().min(1),
  })
  .strict();
export type CaregiverSummaryParams = z.infer<
  typeof CaregiverSummaryParamsSchema
>;

export const CaregiverSummarySectionsSchema = z
  .object({
    senior_summary: createProtectedSectionSchema(
      CaregiverSeniorSummaryDTOSchema,
    ),
    connections_count: createProtectedSectionSchema(
      CaregiverConnectionsCountDTOSchema,
    ),
    upcoming_activities: createProtectedSectionSchema(
      CaregiverUpcomingActivitiesDTOSchema,
    ),
    activity_history: createProtectedSectionSchema(
      CaregiverActivityHistoryDTOSchema,
    ),
    interests: createProtectedSectionSchema(CaregiverInterestsDTOSchema),
    synthetic_steps: createProtectedSectionSchema(
      CaregiverSyntheticStepsDTOSchema,
    ),
    recorded_activity_index: createProtectedSectionSchema(
      CaregiverRecordedActivityIndexDTOSchema,
    ),
    synthetic_location: createProtectedSectionSchema(
      CaregiverSyntheticLocationDTOSchema,
    ),
  })
  .strict();
export type CaregiverSummarySections = z.infer<
  typeof CaregiverSummarySectionsSchema
>;

export const CaregiverSummaryResponseSchema = z
  .object({
    relationshipId: z.string().min(1),
    seniorId: z.string().min(1),
    caregiverId: z.string().min(1),
    relationshipLabelIt: z.string().min(1).max(80),
    relationshipStatus: z.literal("active"),
    timezone: z.literal(RECORDED_ACTIVITY_TIMEZONE),
    generatedAt: IsoTimestampSchema,
    nonClinicalDisclaimerIt: z.string().min(1).max(300),
    grantedScopes: z.array(CaregiverPermissionScopeSchema),
    sections: CaregiverSummarySectionsSchema,
  })
  .strict()
  .superRefine((val, ctx) => {
    const grantedSet = new Set(val.grantedScopes);
    if (grantedSet.size !== val.grantedScopes.length) {
      ctx.addIssue({
        code: "custom",
        path: ["grantedScopes"],
        message: "grantedScopes non può contenere ambiti duplicati.",
      });
    }
    for (const scope of CAREGIVER_PERMISSION_SCOPES) {
      const section = val.sections[scope];
      const isGranted = grantedSet.has(scope);
      if (!isGranted && section.status !== "not_shared") {
        ctx.addIssue({
          code: "custom",
          path: ["sections", scope],
          message: `L'ambito "${scope}" non è condiviso e deve avere status "not_shared".`,
        });
      }
      if (isGranted && section.status === "not_shared") {
        ctx.addIssue({
          code: "custom",
          path: ["sections", scope],
          message: `L'ambito "${scope}" è autorizzato ma la sezione riporta "not_shared".`,
        });
      }
    }
  });
export type CaregiverSummaryResponse = z.infer<
  typeof CaregiverSummaryResponseSchema
>;

export const CaregiverSummaryApiEnvelopeSchema = createApiEnvelopeSchema(
  CaregiverSummaryResponseSchema,
);

/**
 * `PUT /api/users/me/caregiver-grants` (and optional read shape)
 */
export const UpdateCaregiverGrantsRequestSchema = z
  .object({
    caregiverUserId: z.string().min(1),
    relationshipStatus: CaregiverRelationshipStatusSchema.optional(),
    grants: CaregiverGrantsMapSchema,
  })
  .strict();
export type UpdateCaregiverGrantsRequest = z.infer<
  typeof UpdateCaregiverGrantsRequestSchema
>;

export const CaregiverGrantRecordDTOSchema = z
  .object({
    relationshipId: z.string().min(1),
    seniorId: z.string().min(1),
    caregiverUserId: z.string().min(1),
    caregiverDisplayName: z.string().min(1).max(80),
    relationshipLabelIt: z.string().min(1).max(80),
    relationshipStatus: CaregiverRelationshipStatusSchema,
    grants: CaregiverGrantsMapSchema,
    grantedScopes: z.array(CaregiverPermissionScopeSchema),
    updatedAt: IsoTimestampSchema,
    revokedAt: IsoTimestampSchema.nullable(),
  })
  .strict()
  .superRefine((val, ctx) => {
    const grantedSet = new Set(val.grantedScopes);
    if (grantedSet.size !== val.grantedScopes.length) {
      ctx.addIssue({
        code: "custom",
        path: ["grantedScopes"],
        message: "grantedScopes non può contenere ambiti duplicati.",
      });
    }

    if (val.relationshipStatus === "revoked") {
      if (val.grantedScopes.length > 0) {
        ctx.addIssue({
          code: "custom",
          path: ["grantedScopes"],
          message:
            "Quando la relazione caregiver è revocata, grantedScopes deve essere vuoto.",
        });
      }
      if (val.revokedAt === null) {
        ctx.addIssue({
          code: "custom",
          path: ["revokedAt"],
          message:
            "Quando la relazione caregiver è revocata, revokedAt è obbligatorio.",
        });
      }
      return;
    }

    if (val.revokedAt !== null) {
      ctx.addIssue({
        code: "custom",
        path: ["revokedAt"],
        message:
          "Quando la relazione caregiver è attiva, revokedAt deve essere null.",
      });
    }

    const expectedGranted = CAREGIVER_PERMISSION_SCOPES.filter(
      (scope) => val.grants[scope],
    );
    if (
      expectedGranted.length !== grantedSet.size ||
      expectedGranted.some((scope) => !grantedSet.has(scope))
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["grantedScopes"],
        message:
          "grantedScopes deve corrispondere esattamente agli ambiti con valore true in grants.",
      });
    }
  });
export type CaregiverGrantRecordDTO = z.infer<
  typeof CaregiverGrantRecordDTOSchema
>;

export const UpdateCaregiverGrantsResponseSchema =
  CaregiverGrantRecordDTOSchema;
export type UpdateCaregiverGrantsResponse = CaregiverGrantRecordDTO;

export const UpdateCaregiverGrantsApiEnvelopeSchema = createApiEnvelopeSchema(
  UpdateCaregiverGrantsResponseSchema,
);

export const GetCaregiverGrantsResponseSchema = z
  .object({
    relationships: z.array(CaregiverGrantRecordDTOSchema),
  })
  .strict();
export type GetCaregiverGrantsResponse = z.infer<
  typeof GetCaregiverGrantsResponseSchema
>;

export const GetCaregiverGrantsApiEnvelopeSchema = createApiEnvelopeSchema(
  GetCaregiverGrantsResponseSchema,
);
