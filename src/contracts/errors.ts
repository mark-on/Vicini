import { z } from "zod";

export const API_ERROR_CODES = [
  "VALIDATION_ERROR",
  "INVALID_VENUE",
  "UNAUTHENTICATED",
  "FORBIDDEN_ROLE",
  "FORBIDDEN_OWNERSHIP",
  "NOT_CONNECTED",
  "TARGET_NOT_DISCOVERABLE",
  "CAREGIVER_PERMISSION_REVOKED",
  "RESOURCE_NOT_FOUND",
  "EVENT_FULL",
  "ALREADY_JOINED",
  "NOT_PARTICIPATING",
  "ORGANIZER_CANNOT_LEAVE",
  "EVENT_ALREADY_STARTED",
  "ALREADY_ANSWERED_TODAY",
  "PAST_DATE_IMMUTABLE",
  "RELATIONSHIP_EXISTS",
  "PROPOSAL_EXPIRED",
  "PROPOSAL_STALE",
  "INTERNAL_ERROR",
] as const;

export const ApiErrorCodeSchema = z.enum(API_ERROR_CODES);
export type ApiErrorCode = z.infer<typeof ApiErrorCodeSchema>;

export const API_ERROR_HTTP_STATUS: Record<ApiErrorCode, number> = {
  VALIDATION_ERROR: 400,
  INVALID_VENUE: 400,
  UNAUTHENTICATED: 401,
  FORBIDDEN_ROLE: 403,
  FORBIDDEN_OWNERSHIP: 403,
  NOT_CONNECTED: 403,
  TARGET_NOT_DISCOVERABLE: 403,
  CAREGIVER_PERMISSION_REVOKED: 403,
  RESOURCE_NOT_FOUND: 404,
  EVENT_FULL: 409,
  ALREADY_JOINED: 409,
  NOT_PARTICIPATING: 409,
  ORGANIZER_CANNOT_LEAVE: 409,
  EVENT_ALREADY_STARTED: 409,
  ALREADY_ANSWERED_TODAY: 409,
  PAST_DATE_IMMUTABLE: 409,
  RELATIONSHIP_EXISTS: 409,
  PROPOSAL_EXPIRED: 409,
  PROPOSAL_STALE: 409,
  INTERNAL_ERROR: 500,
};

export const ApiErrorDetailSchema = z
  .object({
    code: ApiErrorCodeSchema,
    messageIt: z.string().min(1),
    fieldErrors: z.record(z.string(), z.array(z.string().min(1))).optional(),
  })
  .strict();

export type ApiErrorDetail = z.infer<typeof ApiErrorDetailSchema>;

export const ApiErrorEnvelopeSchema = z
  .object({
    ok: z.literal(false),
    error: ApiErrorDetailSchema,
  })
  .strict();

export type ApiErrorEnvelope = z.infer<typeof ApiErrorEnvelopeSchema>;

export function createApiSuccessEnvelopeSchema<T extends z.ZodTypeAny>(
  dataSchema: T,
) {
  return z
    .object({
      ok: z.literal(true),
      data: dataSchema,
    })
    .strict();
}

export function createApiEnvelopeSchema<T extends z.ZodTypeAny>(dataSchema: T) {
  return z.discriminatedUnion("ok", [
    createApiSuccessEnvelopeSchema(dataSchema),
    ApiErrorEnvelopeSchema,
  ]);
}

export interface ApiSuccessEnvelope<T> {
  ok: true;
  data: T;
}

export type ApiEnvelope<T> = ApiSuccessEnvelope<T> | ApiErrorEnvelope;

export function okEnvelope<T>(data: T): ApiSuccessEnvelope<T> {
  return { ok: true, data };
}

export function errorEnvelope(
  code: ApiErrorCode,
  messageIt: string,
  fieldErrors?: Record<string, string[]>,
): ApiErrorEnvelope {
  return {
    ok: false,
    error: fieldErrors
      ? { code, messageIt, fieldErrors }
      : { code, messageIt },
  };
}
