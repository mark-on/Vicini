import { z } from "zod";
import { InterestTagSchema, IsoDateSchema } from "./taxonomy";

export const DAILY_QUESTION_CATEGORIES = [
  "cibo_convivialita",
  "movimento_leggero",
  "cultura_intrattenimento",
  "creativita_scoperta",
  "stile_sociale",
] as const;

export const DailyQuestionCategorySchema = z.enum(DAILY_QUESTION_CATEGORIES);
export type DailyQuestionCategory = z.infer<typeof DailyQuestionCategorySchema>;

export const DAILY_QUESTION_PRESENTATION_TYPES = [
  "image_cards",
  "text_options",
] as const;

export const DailyQuestionPresentationTypeSchema = z.enum(
  DAILY_QUESTION_PRESENTATION_TYPES,
);
export type DailyQuestionPresentationType = z.infer<
  typeof DailyQuestionPresentationTypeSchema
>;

export const DailyQuestionInterestMappingSchema = z
  .object({
    tag: InterestTagSchema,
    delta: z.number().min(0).max(0.5),
  })
  .strict();
export type DailyQuestionInterestMapping = z.infer<
  typeof DailyQuestionInterestMappingSchema
>;

export const DailyQuestionOptionDTOSchema = z
  .object({
    optionId: z.string().min(1),
    labelIt: z.string().min(1).max(120),
    imageAssetPath: z.string().min(1).nullable().optional(),
    altTextIt: z.string().min(1).max(180),
    interestMappings: z.array(DailyQuestionInterestMappingSchema),
  })
  .strict();
export type DailyQuestionOptionDTO = z.infer<
  typeof DailyQuestionOptionDTOSchema
>;

export const DailyQuestionDTOSchema = z
  .object({
    id: z.string().min(1),
    category: DailyQuestionCategorySchema,
    promptIt: z.string().min(4).max(200),
    presentationType: DailyQuestionPresentationTypeSchema,
    options: z.array(DailyQuestionOptionDTOSchema).min(2).max(4),
  })
  .strict();
export type DailyQuestionDTO = z.infer<typeof DailyQuestionDTOSchema>;

export const DAILY_QUESTION_TODAY_STATUSES = [
  "pending",
  "answered",
  "skipped",
  "exhausted",
] as const;

export const DailyQuestionTodayStatusSchema = z.enum(
  DAILY_QUESTION_TODAY_STATUSES,
);
export type DailyQuestionTodayStatus = z.infer<
  typeof DailyQuestionTodayStatusSchema
>;

export const DailyQuestionTodayQuerySchema = z
  .object({
    dateOverride: IsoDateSchema.optional(),
  })
  .strict();
export type DailyQuestionTodayQuery = z.infer<
  typeof DailyQuestionTodayQuerySchema
>;

export const DailyQuestionTodayResponseSchema = z
  .object({
    scheduledDate: IsoDateSchema,
    timezone: z.string().min(1),
    status: DailyQuestionTodayStatusSchema,
    question: DailyQuestionDTOSchema.nullable(),
    selectedOptionId: z.string().min(1).nullable(),
    canReviseToday: z.boolean(),
  })
  .strict();
export type DailyQuestionTodayResponse = z.infer<
  typeof DailyQuestionTodayResponseSchema
>;

export const DailyQuestionAnswerRequestSchema = z
  .object({
    questionId: z.string().min(1),
    scheduledDate: IsoDateSchema,
    status: z.enum(["answered", "skipped"]),
    selectedOptionId: z.string().min(1).nullable().optional(),
    allowRevision: z.boolean().optional().default(false),
  })
  .strict()
  .superRefine((val, ctx) => {
    if (val.status === "answered" && !val.selectedOptionId) {
      ctx.addIssue({
        code: "custom",
        path: ["selectedOptionId"],
        message: "Seleziona una risposta prima di inviare.",
      });
    }
    if (val.status === "skipped" && val.selectedOptionId != null) {
      ctx.addIssue({
        code: "custom",
        path: ["selectedOptionId"],
        message: "Quando salti la domanda non deve essere indicata un'opzione.",
      });
    }
  });
export type DailyQuestionAnswerRequest = z.infer<
  typeof DailyQuestionAnswerRequestSchema
>;

export const DailyQuestionAnswerResponseSchema = z
  .object({
    recorded: z.literal(true),
    idempotentReplay: z.boolean(),
    revisionApplied: z.boolean(),
    status: z.enum(["answered", "skipped"]),
    affectedInterests: z.array(InterestTagSchema),
  })
  .strict();
export type DailyQuestionAnswerResponse = z.infer<
  typeof DailyQuestionAnswerResponseSchema
>;
