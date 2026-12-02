import { z } from "zod";
import {
  AccessibilityTagSchema,
  InterestTagSchema,
  IsoTimestampSchema,
  NeighborhoodSchema,
  PublicLatitudeSchema,
  PublicLongitudeSchema,
} from "./taxonomy";

export const EVENT_VIEWER_STATUSES = [
  "none",
  "joined",
  "invited",
  "organizer",
] as const;
export const EventViewerStatusSchema = z.enum(EVENT_VIEWER_STATUSES);
export type EventViewerStatus = z.infer<typeof EventViewerStatusSchema>;

export const EVENT_NOVELTY_LEVELS = ["familiar", "gentle_stretch"] as const;
export const EventNoveltyLevelSchema = z.enum(EVENT_NOVELTY_LEVELS);
export type EventNoveltyLevel = z.infer<typeof EventNoveltyLevelSchema>;

export const EVENT_STATUSES = ["published", "cancelled"] as const;
export const EventStatusSchema = z.enum(EVENT_STATUSES);
export type EventStatus = z.infer<typeof EventStatusSchema>;

export const EVENT_SCOPES = ["upcoming", "past", "mine"] as const;
export const EventScopeSchema = z.enum(EVENT_SCOPES);
export type EventScope = z.infer<typeof EventScopeSchema>;

export const VisibleParticipantDTOSchema = z
  .object({
    userId: z.string().min(1),
    displayName: z.string().min(1).max(80),
  })
  .strict();
export type VisibleParticipantDTO = z.infer<typeof VisibleParticipantDTOSchema>;

export const EventSummaryDTOSchema = z
  .object({
    id: z.string().min(1),
    title: z.string().min(4).max(100),
    categoryTag: InterestTagSchema,
    secondaryTags: z.array(InterestTagSchema).max(2),
    neighborhood: NeighborhoodSchema,
    venueName: z.string().min(3).max(120),
    locationLabel: z.string().min(3).max(140),
    publicLatitude: PublicLatitudeSchema,
    publicLongitude: PublicLongitudeSchema,
    startsAt: IsoTimestampSchema,
    endsAt: IsoTimestampSchema,
    maxParticipants: z.number().int().min(2).max(50),
    participantCount: z.number().int().min(0),
    spotsRemaining: z.number().int().min(0),
    viewerStatus: EventViewerStatusSchema,
    accessibilityTags: z.array(AccessibilityTagSchema),
  })
  .strict();
export type EventSummaryDTO = z.infer<typeof EventSummaryDTOSchema>;

export const EventDetailDTOSchema = EventSummaryDTOSchema.extend({
  description: z.string().min(10).max(800),
  organizerDisplayName: z.string().min(1).max(80),
  visibleParticipants: z.array(VisibleParticipantDTOSchema),
}).strict();
export type EventDetailDTO = z.infer<typeof EventDetailDTOSchema>;

export const EventMapDefaultsDTOSchema = z
  .object({
    centerLat: PublicLatitudeSchema,
    centerLng: PublicLongitudeSchema,
    zoom: z.number().int().min(1).max(20),
  })
  .strict();
export type EventMapDefaultsDTO = z.infer<typeof EventMapDefaultsDTOSchema>;

export const EventBboxSchema = z
  .object({
    minLat: PublicLatitudeSchema,
    minLng: PublicLongitudeSchema,
    maxLat: PublicLatitudeSchema,
    maxLng: PublicLongitudeSchema,
  })
  .strict()
  .superRefine((bbox, ctx) => {
    if (bbox.minLat >= bbox.maxLat) {
      ctx.addIssue({
        code: "custom",
        path: ["minLat"],
        message: "minLat deve essere minore di maxLat.",
      });
    }
    if (bbox.minLng >= bbox.maxLng) {
      ctx.addIssue({
        code: "custom",
        path: ["minLng"],
        message: "minLng deve essere minore di maxLng.",
      });
    }
  });
export type EventBbox = z.infer<typeof EventBboxSchema>;

/**
 * Parses `minLat,minLng,maxLat,maxLng` query string into a validated EventBbox.
 */
export const EventBboxQueryStringSchema = z
  .string()
  .transform((raw, ctx) => {
    const parts = raw.split(",").map((p) => Number(p.trim()));
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) {
      ctx.addIssue({
        code: "custom",
        message:
          "Formato bbox non valido (atteso minLat,minLng,maxLat,maxLng).",
      });
      return z.NEVER;
    }
    const [minLat, minLng, maxLat, maxLng] = parts as [
      number,
      number,
      number,
      number,
    ];
    const parsed = EventBboxSchema.safeParse({
      minLat,
      minLng,
      maxLat,
      maxLng,
    });
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        ctx.addIssue({
          code: "custom",
          message: issue.message,
        });
      }
      return z.NEVER;
    }
    return parsed.data;
  });

export const EventListQuerySchema = z
  .object({
    q: z.string().trim().max(100).optional(),
    category: InterestTagSchema.optional(),
    neighborhood: NeighborhoodSchema.optional(),
    dateFrom: IsoTimestampSchema.optional(),
    dateTo: IsoTimestampSchema.optional(),
    bbox: EventBboxQueryStringSchema.optional(),
    hasSpotsOnly: z.boolean().optional(),
    accessibility: AccessibilityTagSchema.optional(),
    scope: EventScopeSchema.optional().default("upcoming"),
    limit: z.number().int().min(1).max(100).optional().default(50),
    offset: z.number().int().min(0).optional().default(0),
  })
  .strict();
export type EventListQuery = z.infer<typeof EventListQuerySchema>;

export const EventListResponseSchema = z
  .object({
    events: z.array(EventSummaryDTOSchema),
    total: z.number().int().min(0),
    mapDefaults: EventMapDefaultsDTOSchema,
  })
  .strict();
export type EventListResponse = z.infer<typeof EventListResponseSchema>;

export const EventDetailResponseSchema = z
  .object({
    event: EventDetailDTOSchema,
  })
  .strict();
export type EventDetailResponse = z.infer<typeof EventDetailResponseSchema>;

const MAX_EVENT_DURATION_MS = 12 * 60 * 60 * 1000;

export const CreateEventRequestSchema = z
  .object({
    title: z.string().trim().min(4).max(100),
    description: z.string().trim().min(10).max(800),
    categoryTag: InterestTagSchema,
    secondaryTags: z.array(InterestTagSchema).max(2).optional().default([]),
    neighborhood: NeighborhoodSchema,
    venueName: z.string().trim().min(3).max(120),
    locationLabel: z.string().trim().min(3).max(140),
    publicLatitude: PublicLatitudeSchema.optional(),
    publicLongitude: PublicLongitudeSchema.optional(),
    startsAt: IsoTimestampSchema,
    endsAt: IsoTimestampSchema,
    maxParticipants: z.number().int().min(2).max(50),
    accessibilityTags: z.array(AccessibilityTagSchema),
    inviteConnectionIds: z.array(z.string().min(1)).max(20).optional(),
    sourceStateFingerprint: z.string().min(1).optional(),
  })
  .strict()
  .superRefine((val, ctx) => {
    const startMs = Date.parse(val.startsAt);
    const endMs = Date.parse(val.endsAt);
    if (endMs <= startMs) {
      ctx.addIssue({
        code: "custom",
        path: ["endsAt"],
        message: "L'orario di fine deve essere successivo all'orario di inizio.",
      });
    } else if (endMs - startMs > MAX_EVENT_DURATION_MS) {
      ctx.addIssue({
        code: "custom",
        path: ["endsAt"],
        message: "La durata massima di un evento è di 12 ore.",
      });
    }
    const hasLat = val.publicLatitude !== undefined;
    const hasLng = val.publicLongitude !== undefined;
    if (hasLat !== hasLng) {
      ctx.addIssue({
        code: "custom",
        path: ["publicLatitude"],
        message:
          "Indica sia la latitudine sia la longitudine del luogo pubblico, oppure lascia entrambi vuoti.",
      });
    }
  });
export type CreateEventRequest = z.infer<typeof CreateEventRequestSchema>;

export const CreateEventResponseSchema = z
  .object({
    event: EventDetailDTOSchema,
    invitationsCreated: z.number().int().min(0),
  })
  .strict();
export type CreateEventResponse = z.infer<typeof CreateEventResponseSchema>;

export const EventParticipationResponseSchema = z
  .object({
    eventId: z.string().min(1),
    status: z.enum(["joined", "left"]),
    participantCount: z.number().int().min(0),
    spotsRemaining: z.number().int().min(0),
  })
  .strict();
export type EventParticipationResponse = z.infer<
  typeof EventParticipationResponseSchema
>;
