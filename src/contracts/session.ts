import { z } from "zod";
import { AgeRangeSchema, NeighborhoodSchema, UserRoleSchema } from "./taxonomy";

export const SessionUserDTOSchema = z
  .object({
    userId: z.string().min(1),
    displayName: z.string().min(1).max(80),
    role: UserRoleSchema,
    timezone: z.string().min(1).default("Europe/Rome"),
    neighborhood: NeighborhoodSchema.nullable(),
  })
  .strict();
export type SessionUserDTO = z.infer<typeof SessionUserDTOSchema>;

export const DemoPersonaSummaryDTOSchema = z
  .object({
    userId: z.string().min(1),
    displayName: z.string().min(1).max(80),
    role: UserRoleSchema,
    ageRange: AgeRangeSchema.nullable(),
    neighborhood: NeighborhoodSchema.nullable(),
    shortRoleNoteIt: z.string().min(1).max(160),
  })
  .strict();
export type DemoPersonaSummaryDTO = z.infer<typeof DemoPersonaSummaryDTOSchema>;

export const GetSessionResponseSchema = z
  .object({
    activeUser: SessionUserDTOSchema.nullable(),
    demoMode: z.boolean(),
    demoPersonas: z.array(DemoPersonaSummaryDTOSchema),
  })
  .strict();
export type GetSessionResponse = z.infer<typeof GetSessionResponseSchema>;

export const SwitchSessionRequestSchema = z
  .object({
    userId: z.string().min(1),
  })
  .strict();
export type SwitchSessionRequest = z.infer<typeof SwitchSessionRequestSchema>;

export const SwitchSessionResponseSchema = z
  .object({
    activeUser: SessionUserDTOSchema,
  })
  .strict();
export type SwitchSessionResponse = z.infer<typeof SwitchSessionResponseSchema>;
