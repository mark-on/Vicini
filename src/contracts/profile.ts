import { z } from "zod";
import {
  AgeRangeSchema,
  DayGroupSchema,
  InterestTagSchema,
  IsoTimestampSchema,
  NeighborhoodSchema,
  NoveltyPreferenceSchema,
  SocialActivityPaceSchema,
  TimeSlotSchema,
} from "./taxonomy";

export const AvailabilitySlotDTOSchema = z
  .object({
    dayGroup: DayGroupSchema,
    timeSlot: TimeSlotSchema,
  })
  .strict();
export type AvailabilitySlotDTO = z.infer<typeof AvailabilitySlotDTOSchema>;

export const UserProfileDTOSchema = z
  .object({
    userId: z.string().min(1),
    displayName: z.string().min(1).max(80),
    ageRange: AgeRangeSchema,
    neighborhood: NeighborhoodSchema,
    bioIt: z.string().max(240),
    noveltyPreference: NoveltyPreferenceSchema,
    socialActivityPace: SocialActivityPaceSchema,
    requiresStepFreeAccess: z.boolean(),
    discoverable: z.boolean(),
    showInEventLists: z.boolean(),
    allowGroupPlanningInterests: z.boolean(),
    allowGroupPlanningAvailability: z.boolean(),
    updatedAt: IsoTimestampSchema,
  })
  .strict();
export type UserProfileDTO = z.infer<typeof UserProfileDTOSchema>;

export const InferredInterestDTOSchema = z
  .object({
    tag: InterestTagSchema,
    inferredWeight: z.number().min(0).max(1),
    boostedByDailyQuestion: z.boolean(),
    lastAnsweredAt: IsoTimestampSchema,
  })
  .strict();
export type InferredInterestDTO = z.infer<typeof InferredInterestDTOSchema>;

export const EffectiveWeightDTOSchema = z
  .object({
    tag: InterestTagSchema,
    weight: z.number().min(0).max(1),
    explicit: z.boolean(),
    boostedByDailyQuestion: z.boolean(),
    suppressed: z.boolean(),
  })
  .strict();
export type EffectiveWeightDTO = z.infer<typeof EffectiveWeightDTOSchema>;

export const GetProfileResponseSchema = z
  .object({
    profile: UserProfileDTOSchema,
    explicitInterests: z.array(InterestTagSchema).max(8),
    inferredInterests: z.array(InferredInterestDTOSchema),
    suppressedTags: z.array(InterestTagSchema),
    effectiveWeights: z.array(EffectiveWeightDTOSchema),
    availabilities: z.array(AvailabilitySlotDTOSchema),
  })
  .strict();
export type GetProfileResponse = z.infer<typeof GetProfileResponseSchema>;

export const UpdateProfileRequestSchema = z
  .object({
    neighborhood: NeighborhoodSchema.optional(),
    noveltyPreference: NoveltyPreferenceSchema.optional(),
    socialActivityPace: SocialActivityPaceSchema.optional(),
    requiresStepFreeAccess: z.boolean().optional(),
    discoverable: z.boolean().optional(),
    showInEventLists: z.boolean().optional(),
    allowGroupPlanningInterests: z.boolean().optional(),
    allowGroupPlanningAvailability: z.boolean().optional(),
    bioIt: z.string().max(240).optional(),
    explicitInterests: z.array(InterestTagSchema).min(1).max(8).optional(),
    availabilities: z.array(AvailabilitySlotDTOSchema).max(6).optional(),
  })
  .strict();
export type UpdateProfileRequest = z.infer<typeof UpdateProfileRequestSchema>;

export const INTEREST_OVERRIDE_ACTIONS = [
  "suppress",
  "promote",
  "clear_suppression",
] as const;

export const InterestOverrideActionSchema = z.enum(INTEREST_OVERRIDE_ACTIONS);
export type InterestOverrideAction = z.infer<
  typeof InterestOverrideActionSchema
>;

export const InterestOverrideRequestSchema = z
  .object({
    tag: InterestTagSchema,
    action: InterestOverrideActionSchema,
  })
  .strict();
export type InterestOverrideRequest = z.infer<
  typeof InterestOverrideRequestSchema
>;

export const InterestOverrideResponseSchema = z
  .object({
    explicitInterests: z.array(InterestTagSchema).max(8),
    suppressedTags: z.array(InterestTagSchema),
    effectiveWeights: z.array(EffectiveWeightDTOSchema),
  })
  .strict();
export type InterestOverrideResponse = z.infer<
  typeof InterestOverrideResponseSchema
>;
