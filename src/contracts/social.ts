import { z } from "zod";
import { createApiEnvelopeSchema } from "./errors";
import {
  AgeRangeSchema,
  InterestTagSchema,
  IsoTimestampSchema,
  NeighborhoodSchema,
} from "./taxonomy";

export const INVITATION_DIRECTIONS = ["received", "sent"] as const;
export const InvitationDirectionSchema = z.enum(INVITATION_DIRECTIONS);
export type InvitationDirection = z.infer<typeof InvitationDirectionSchema>;

export const INVITATION_STATUSES = ["pending", "accepted", "declined"] as const;
export const InvitationStatusSchema = z.enum(INVITATION_STATUSES);
export type InvitationStatus = z.infer<typeof InvitationStatusSchema>;

export const EventInvitationDTOSchema = z
  .object({
    id: z.string().min(1),
    eventId: z.string().min(1),
    eventTitle: z.string().min(4).max(100),
    eventCategoryTag: InterestTagSchema,
    eventNeighborhood: NeighborhoodSchema,
    eventLocationLabel: z.string().min(3).max(140),
    eventStartsAt: IsoTimestampSchema,
    eventEndsAt: IsoTimestampSchema,
    inviterId: z.string().min(1),
    inviterDisplayName: z.string().min(1).max(80),
    inviteeId: z.string().min(1),
    inviteeDisplayName: z.string().min(1).max(80),
    status: InvitationStatusSchema,
    createdAt: IsoTimestampSchema,
    respondedAt: IsoTimestampSchema.nullable(),
  })
  .strict();
export type EventInvitationDTO = z.infer<typeof EventInvitationDTOSchema>;

export const InvitationsListQuerySchema = z
  .object({
    direction: InvitationDirectionSchema.optional().default("received"),
  })
  .strict();
export type InvitationsListQuery = z.infer<typeof InvitationsListQuerySchema>;

export const InvitationsListResponseSchema = z
  .object({
    invitations: z.array(EventInvitationDTOSchema),
  })
  .strict();
export type InvitationsListResponse = z.infer<
  typeof InvitationsListResponseSchema
>;

export const RespondInvitationRequestSchema = z
  .object({
    action: z.enum(["accept", "decline"]),
  })
  .strict();
export type RespondInvitationRequest = z.infer<
  typeof RespondInvitationRequestSchema
>;

export const RespondInvitationResponseSchema = z
  .object({
    invitationId: z.string().min(1),
    eventId: z.string().min(1),
    status: z.enum(["accepted", "declined"]),
    participantCount: z.number().int().min(0).optional(),
    spotsRemaining: z.number().int().min(0).optional(),
  })
  .strict();
export type RespondInvitationResponse = z.infer<
  typeof RespondInvitationResponseSchema
>;

export const RELATIONSHIP_STATUSES = [
  "pending",
  "accepted",
  "declined",
  "removed",
] as const;
export const RelationshipStatusSchema = z.enum(RELATIONSHIP_STATUSES);
export type RelationshipStatus = z.infer<typeof RelationshipStatusSchema>;

export const ConnectionSummaryDTOSchema = z
  .object({
    relationshipId: z.string().min(1),
    otherUserId: z.string().min(1),
    displayName: z.string().min(1).max(80),
    ageRange: AgeRangeSchema,
    neighborhood: NeighborhoodSchema,
    sharedInterests: z.array(InterestTagSchema),
    status: z.enum(["pending", "accepted"]),
    createdAt: IsoTimestampSchema,
  })
  .strict();
export type ConnectionSummaryDTO = z.infer<typeof ConnectionSummaryDTOSchema>;

export const ConnectionsListResponseSchema = z
  .object({
    accepted: z.array(ConnectionSummaryDTOSchema),
    pendingSent: z.array(ConnectionSummaryDTOSchema),
    pendingReceived: z.array(ConnectionSummaryDTOSchema),
  })
  .strict();
export type ConnectionsListResponse = z.infer<
  typeof ConnectionsListResponseSchema
>;

export const RequestConnectionRequestSchema = z
  .object({
    targetUserId: z.string().min(1),
  })
  .strict();
export type RequestConnectionRequest = z.infer<
  typeof RequestConnectionRequestSchema
>;

export const RequestConnectionResponseSchema = z
  .object({
    relationshipId: z.string().min(1),
    targetUserId: z.string().min(1),
    status: z.literal("pending"),
  })
  .strict();
export type RequestConnectionResponse = z.infer<
  typeof RequestConnectionResponseSchema
>;

export const RespondConnectionRequestSchema = z
  .object({
    action: z.enum(["accept", "decline"]),
  })
  .strict();
export type RespondConnectionRequest = z.infer<
  typeof RespondConnectionRequestSchema
>;

export const RespondConnectionResponseSchema = z
  .object({
    relationshipId: z.string().min(1),
    status: z.enum(["accepted", "declined"]),
  })
  .strict();
export type RespondConnectionResponse = z.infer<
  typeof RespondConnectionResponseSchema
>;

/**
 * Hydrated consented profile for Mode A manual discovery (`GET /api/users/discoverable`)
 * and Mode B People Discovery (`discover_people`).
 * Never returned for users with `discoverable === false`.
 */
export const DiscoverablePersonDTOSchema = z
  .object({
    userId: z.string().min(1),
    displayName: z.string().min(1).max(80),
    ageRange: AgeRangeSchema,
    neighborhood: NeighborhoodSchema,
    bioIt: z.string().max(240),
    sharedInterests: z.array(InterestTagSchema),
    mutualConnectionsCount: z.number().int().min(0),
    sharedPastEventsCount: z.number().int().min(0),
  })
  .strict();
export type DiscoverablePersonDTO = z.infer<typeof DiscoverablePersonDTOSchema>;

/**
 * Optional query filters for `GET /api/users/discoverable` (Mode A manual discovery).
 * Independent of the LLM Organizer; only returns authorized discoverable senior profiles.
 */
export const DiscoverablePeopleQuerySchema = z
  .object({
    neighborhood: NeighborhoodSchema.optional(),
    interest: InterestTagSchema.optional(),
    q: z.string().trim().max(100).optional(),
  })
  .strict();
export type DiscoverablePeopleQuery = z.infer<
  typeof DiscoverablePeopleQuerySchema
>;

/**
 * Response payload for `GET /api/users/discoverable`.
 * Reuses `DiscoverablePersonDTO` and excludes self, unconsented (`discoverable === false`),
 * and existing relationship profiles.
 */
export const DiscoverablePeopleResponseSchema = z
  .object({
    people: z.array(DiscoverablePersonDTOSchema),
  })
  .strict();
export type DiscoverablePeopleResponse = z.infer<
  typeof DiscoverablePeopleResponseSchema
>;

export const DiscoverablePeopleApiEnvelopeSchema = createApiEnvelopeSchema(
  DiscoverablePeopleResponseSchema,
);
