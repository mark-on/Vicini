import { z } from "zod";
import {
  EventSummaryDTOSchema,
  InterestTagSchema,
  IsoTimestampSchema,
  NeighborhoodSchema,
  NoveltyPreferenceSchema,
  SocialActivityPaceSchema,
} from "@/contracts";

/**
 * Approved ProtectedSection discriminated union for server-authorized Caregiver data.
 * Never computed or bypassed client-side: the server enforces every grant and data threshold.
 */
export function createProtectedSectionSchema<T extends z.ZodTypeAny>(
  dataSchema: T,
) {
  return z.discriminatedUnion("status", [
    z
      .object({
        status: z.literal("not_shared"),
        reasonIt: z.string().min(1).optional(),
      })
      .strict(),
    z
      .object({
        status: z.literal("insufficient_data"),
        reasonIt: z.string().min(1).optional(),
      })
      .strict(),
    z
      .object({
        status: z.literal("available"),
        data: dataSchema,
      })
      .strict(),
  ]);
}

export type ProtectedSection<T> =
  | { status: "not_shared"; reasonIt?: string }
  | { status: "insufficient_data"; reasonIt?: string }
  | { status: "available"; data: T };

export const RecordedSocialActivityIndicatorSchema = z
  .object({
    level: z.enum(["regular_recorded_activity", "low_recorded_activity"]),
    labelIt: z.string().min(1),
    confirmedActivitiesCount: z.number().int().min(0),
    referencePeriodDays: z.literal(28),
    baselineDescriptionIt: z.string().min(1),
    nonClinicalDisclaimerIt: z.string().min(1),
  })
  .strict();
export type RecordedSocialActivityIndicator = z.infer<
  typeof RecordedSocialActivityIndicatorSchema
>;

export const SyntheticStepsMetricSchema = z
  .object({
    dailySteps: z.number().int().min(0),
    sourceKind: z.literal("synthetic_demo"),
    sourceLabelIt: z.string().min(1),
  })
  .strict();
export type SyntheticStepsMetric = z.infer<typeof SyntheticStepsMetricSchema>;

export const SyntheticLocationMetricSchema = z
  .object({
    neighborhood: NeighborhoodSchema,
    approximateAreaLabelIt: z.string().min(1),
    sourceKind: z.literal("synthetic_demo"),
    sourceLabelIt: z.string().min(1),
  })
  .strict();
export type SyntheticLocationMetric = z.infer<
  typeof SyntheticLocationMetricSchema
>;

export const CaregiverNotificationDTOSchema = z
  .object({
    id: z.string().min(1),
    kind: z.enum(["activity_joined", "new_connection", "vic_suggestion"]),
    titleIt: z.string().min(1),
    bodyIt: z.string().min(1),
    createdAt: IsoTimestampSchema,
    read: z.boolean(),
    sourceKind: z.enum(["recorded_activity", "synthetic_demo"]),
  })
  .strict();
export type CaregiverNotificationDTO = z.infer<
  typeof CaregiverNotificationDTOSchema
>;

export const CaregiverSocialPreferencesDTOSchema = z
  .object({
    interests: z.array(InterestTagSchema),
    socialActivityPace: SocialActivityPaceSchema,
    noveltyPreference: NoveltyPreferenceSchema,
    requiresStepFreeAccess: z.boolean(),
    discoverable: z.boolean(),
  })
  .strict();
export type CaregiverSocialPreferencesDTO = z.infer<
  typeof CaregiverSocialPreferencesDTOSchema
>;

export const CaregiverSummaryDTOSchema = z
  .object({
    relationshipId: z.string().min(1),
    caregiverDisplayName: z.string().min(1),
    seniorUserId: z.string().min(1),
    seniorDisplayName: z.string().min(1),
    seniorAgeRange: z.string().min(1),
    nonClinicalDisclaimerIt: z.string().min(1),
    upcomingEvents: createProtectedSectionSchema(z.array(EventSummaryDTOSchema)),
    pastEvents: createProtectedSectionSchema(z.array(EventSummaryDTOSchema)),
    connectionsCount: createProtectedSectionSchema(z.number().int().min(0)),
    interestsAndPreferences: createProtectedSectionSchema(
      CaregiverSocialPreferencesDTOSchema,
    ),
    recordedSocialActivity: createProtectedSectionSchema(
      RecordedSocialActivityIndicatorSchema,
    ),
    syntheticSteps: createProtectedSectionSchema(SyntheticStepsMetricSchema),
    syntheticLocation: createProtectedSectionSchema(
      SyntheticLocationMetricSchema,
    ),
    notifications: createProtectedSectionSchema(
      z.array(CaregiverNotificationDTOSchema),
    ),
  })
  .strict();
export type CaregiverSummaryDTO = z.infer<typeof CaregiverSummaryDTOSchema>;

export const CaregiverPermissionGrantsSchema = z
  .object({
    relationshipId: z.string().min(1),
    caregiverDisplayName: z.string().min(1),
    status: z.enum(["active", "revoked"]),
    scopes: z
      .object({
        upcomingEvents: z.boolean(),
        connectionsCount: z.boolean(),
        interestsAndPreferences: z.boolean(),
        recordedSocialActivity: z.boolean(),
        syntheticSteps: z.boolean(),
        syntheticLocation: z.boolean(),
        notifications: z.boolean(),
      })
      .strict(),
  })
  .strict();
export type CaregiverPermissionGrants = z.infer<
  typeof CaregiverPermissionGrantsSchema
>;

export const UpdateCaregiverPermissionsRequestSchema = z
  .object({
    relationshipId: z.string().min(1),
    scopes: CaregiverPermissionGrantsSchema.shape.scopes,
  })
  .strict();
export type UpdateCaregiverPermissionsRequest = z.infer<
  typeof UpdateCaregiverPermissionsRequestSchema
>;

export const DiscoverablePeopleListResponseSchema = z
  .object({
    people: z.array(
      z
        .object({
          userId: z.string().min(1),
          displayName: z.string().min(1).max(80),
          ageRange: z.enum(["60-69", "70-79", "80+"]),
          neighborhood: NeighborhoodSchema,
          bioIt: z.string().max(240),
          sharedInterests: z.array(InterestTagSchema),
          mutualConnectionsCount: z.number().int().min(0),
          sharedPastEventsCount: z.number().int().min(0),
        })
        .strict(),
    ),
  })
  .strict();
export type DiscoverablePeopleListResponse = z.infer<
  typeof DiscoverablePeopleListResponseSchema
>;
