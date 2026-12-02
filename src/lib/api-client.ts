import {
  ConfirmProposalResponseSchema,
  ConnectionsListResponseSchema,
  CreateEventResponseSchema,
  DailyQuestionAnswerResponseSchema,
  DailyQuestionTodayResponseSchema,
  EventDetailResponseSchema,
  EventListResponseSchema,
  EventParticipationResponseSchema,
  GetProfileResponseSchema,
  GetSessionResponseSchema,
  InterestOverrideResponseSchema,
  InvitationsListResponseSchema,
  OrganizationPlanDTOSchema,
  RequestConnectionResponseSchema,
  RespondConnectionResponseSchema,
  RespondInvitationResponseSchema,
  SwitchSessionResponseSchema,
  type ApiErrorCode,
  type ConfirmProposalBody,
  type ConfirmProposalResponse,
  type ConnectionsListResponse,
  type CreateEventRequest,
  type CreateEventResponse,
  type DailyQuestionAnswerRequest,
  type DailyQuestionAnswerResponse,
  type DailyQuestionTodayResponse,
  type EventDetailResponse,
  type EventListResponse,
  type EventParticipationResponse,
  type GetProfileResponse,
  type GetSessionResponse,
  type InterestOverrideRequest,
  type InterestOverrideResponse,
  type InvitationsListResponse,
  type InvitationDirection,
  type OrganizationPlanDTO,
  type OrganizeRequestDTO,
  type RequestConnectionResponse,
  type RespondConnectionResponse,
  type RespondInvitationResponse,
  type SwitchSessionResponse,
  type UpdateProfileRequest,
} from "@/contracts";
import type { ZodType } from "zod";
import {
  buildDemoOrganizationPlan,
  DEMO_CONNECTIONS,
  DEMO_DAILY_QUESTION,
  DEMO_EVENTS_DETAILED,
  DEMO_INVITATIONS,
  DEMO_PROFILE,
  DEMO_SESSION,
  getDemoEventList,
  toEventSummary,
} from "@/mocks/demo-data";

export class ViciniApiError extends Error {
  public readonly status: number;
  public readonly code: ApiErrorCode | "NETWORK_ERROR" | "ENDPOINT_UNAVAILABLE";
  public readonly fieldErrors?: Record<string, string[]>;

  constructor(
    messageIt: string,
    status: number,
    code: ApiErrorCode | "NETWORK_ERROR" | "ENDPOINT_UNAVAILABLE",
    fieldErrors?: Record<string, string[]>,
  ) {
    super(messageIt);
    this.name = "ViciniApiError";
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

export interface ApiResult<T> {
  data: T;
  isDemoFallback: boolean;
}

const USE_MOCKS_ENV = process.env.NEXT_PUBLIC_USE_MOCKS === "true";

async function requestJson<T>(
  url: string,
  schema: ZodType<T>,
  init?: RequestInit,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/json",
        ...(init?.headers ?? {}),
      },
      ...init,
    });
  } catch {
    throw new ViciniApiError(
      "Impossibile contattare il server al momento. Controlla la connessione e riprova.",
      0,
      "NETWORK_ERROR",
    );
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    if (response.status === 404) {
      throw new ViciniApiError(
        "Funzione non ancora attiva sul server.",
        404,
        "ENDPOINT_UNAVAILABLE",
      );
    }
    throw new ViciniApiError(
      "Risposta del server non valida. Riprova tra poco.",
      response.status,
      "INTERNAL_ERROR",
    );
  }

  const envelope = payload as
    | { ok: true; data: unknown }
    | {
        ok: false;
        error?: {
          code?: ApiErrorCode;
          messageIt?: string;
          fieldErrors?: Record<string, string[]>;
        };
      };

  if (!response.ok || !envelope || envelope.ok !== true) {
    const err =
      envelope && "error" in envelope && envelope.error ? envelope.error : undefined;
    throw new ViciniApiError(
      err?.messageIt ?? "Si è verificato un problema imprevisto. Riprova.",
      response.status,
      err?.code ?? (response.status === 404 ? "ENDPOINT_UNAVAILABLE" : "INTERNAL_ERROR"),
      err?.fieldErrors,
    );
  }

  const parsed = schema.safeParse(envelope.data);
  if (!parsed.success) {
    throw new ViciniApiError(
      "I dati ricevuti non corrispondono al formato atteso.",
      500,
      "INTERNAL_ERROR",
    );
  }
  return parsed.data;
}

function shouldFallbackToDemo(error: unknown): boolean {
  if (USE_MOCKS_ENV) return true;
  if (error instanceof ViciniApiError) {
    return error.code === "ENDPOINT_UNAVAILABLE" || error.status === 404;
  }
  return false;
}

export interface EventQueryParams {
  q?: string;
  category?: string;
  neighborhood?: string;
  scope?: "upcoming" | "past" | "mine";
  hasSpotsOnly?: boolean;
  accessibility?: string;
  bbox?: string;
  limit?: number;
  offset?: number;
}

export const viciniApi = {
  async getSession(): Promise<ApiResult<GetSessionResponse>> {
    if (USE_MOCKS_ENV) {
      return { data: DEMO_SESSION, isDemoFallback: true };
    }
    try {
      const data = await requestJson("/api/session", GetSessionResponseSchema);
      return { data, isDemoFallback: false };
    } catch (error) {
      if (shouldFallbackToDemo(error)) {
        return { data: DEMO_SESSION, isDemoFallback: true };
      }
      throw error;
    }
  },

  async switchSession(userId: string): Promise<ApiResult<SwitchSessionResponse>> {
    if (USE_MOCKS_ENV) {
      const persona =
        DEMO_SESSION.demoPersonas.find((p) => p.userId === userId) ??
        DEMO_SESSION.demoPersonas[0]!;
      return {
        data: {
          activeUser: {
            userId: persona.userId,
            displayName: persona.displayName,
            role: persona.role,
            timezone: "Europe/Rome",
            neighborhood: persona.neighborhood,
          },
        },
        isDemoFallback: true,
      };
    }
    const data = await requestJson("/api/session/switch", SwitchSessionResponseSchema, {
      method: "POST",
      body: JSON.stringify({ userId }),
    });
    return { data, isDemoFallback: false };
  },

  async getProfile(): Promise<ApiResult<GetProfileResponse>> {
    if (USE_MOCKS_ENV) {
      return { data: DEMO_PROFILE, isDemoFallback: true };
    }
    try {
      const data = await requestJson("/api/users/me/profile", GetProfileResponseSchema);
      return { data, isDemoFallback: false };
    } catch (error) {
      if (shouldFallbackToDemo(error)) {
        return { data: DEMO_PROFILE, isDemoFallback: true };
      }
      throw error;
    }
  },

  async updateProfile(
    patch: UpdateProfileRequest,
  ): Promise<ApiResult<GetProfileResponse>> {
    if (USE_MOCKS_ENV) {
      const next: GetProfileResponse = {
        ...DEMO_PROFILE,
        profile: {
          ...DEMO_PROFILE.profile,
          neighborhood: patch.neighborhood ?? DEMO_PROFILE.profile.neighborhood,
          noveltyPreference:
            patch.noveltyPreference ?? DEMO_PROFILE.profile.noveltyPreference,
          socialActivityPace:
            patch.socialActivityPace ?? DEMO_PROFILE.profile.socialActivityPace,
          requiresStepFreeAccess:
            patch.requiresStepFreeAccess ?? DEMO_PROFILE.profile.requiresStepFreeAccess,
          discoverable: patch.discoverable ?? DEMO_PROFILE.profile.discoverable,
          showInEventLists:
            patch.showInEventLists ?? DEMO_PROFILE.profile.showInEventLists,
          allowGroupPlanningInterests:
            patch.allowGroupPlanningInterests ??
            DEMO_PROFILE.profile.allowGroupPlanningInterests,
          allowGroupPlanningAvailability:
            patch.allowGroupPlanningAvailability ??
            DEMO_PROFILE.profile.allowGroupPlanningAvailability,
          bioIt: patch.bioIt ?? DEMO_PROFILE.profile.bioIt,
          updatedAt: new Date().toISOString(),
        },
        explicitInterests: patch.explicitInterests ?? DEMO_PROFILE.explicitInterests,
        availabilities: patch.availabilities ?? DEMO_PROFILE.availabilities,
      };
      return { data: next, isDemoFallback: true };
    }
    const data = await requestJson("/api/users/me/profile", GetProfileResponseSchema, {
      method: "PUT",
      body: JSON.stringify(patch),
    });
    return { data, isDemoFallback: false };
  },

  async overrideInterest(
    payload: InterestOverrideRequest,
  ): Promise<ApiResult<InterestOverrideResponse>> {
    if (USE_MOCKS_ENV) {
      return {
        data: {
          explicitInterests: DEMO_PROFILE.explicitInterests,
          suppressedTags:
            payload.action === "suppress" ? [payload.tag] : [],
          effectiveWeights: DEMO_PROFILE.effectiveWeights,
        },
        isDemoFallback: true,
      };
    }
    const data = await requestJson(
      "/api/users/me/interest-overrides",
      InterestOverrideResponseSchema,
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
    );
    return { data, isDemoFallback: false };
  },

  async getDailyQuestionToday(): Promise<ApiResult<DailyQuestionTodayResponse>> {
    if (USE_MOCKS_ENV) {
      return { data: DEMO_DAILY_QUESTION, isDemoFallback: true };
    }
    try {
      const data = await requestJson(
        "/api/daily-question/today",
        DailyQuestionTodayResponseSchema,
      );
      return { data, isDemoFallback: false };
    } catch (error) {
      if (shouldFallbackToDemo(error)) {
        return { data: DEMO_DAILY_QUESTION, isDemoFallback: true };
      }
      throw error;
    }
  },

  async answerDailyQuestion(
    payload: DailyQuestionAnswerRequest,
  ): Promise<ApiResult<DailyQuestionAnswerResponse>> {
    if (USE_MOCKS_ENV) {
      const chosen = DEMO_DAILY_QUESTION.question?.options.find(
        (o) => o.optionId === payload.selectedOptionId,
      );
      return {
        data: {
          recorded: true,
          idempotentReplay: false,
          revisionApplied: Boolean(payload.allowRevision),
          status: payload.status,
          affectedInterests: chosen
            ? chosen.interestMappings.map((m) => m.tag)
            : [],
        },
        isDemoFallback: true,
      };
    }
    const data = await requestJson(
      "/api/daily-question/answer",
      DailyQuestionAnswerResponseSchema,
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
    );
    return { data, isDemoFallback: false };
  },

  async listEvents(
    params: EventQueryParams = {},
  ): Promise<ApiResult<EventListResponse>> {
    if (USE_MOCKS_ENV) {
      const base = getDemoEventList();
      const filtered = base.events.filter((e) => {
        if (params.category && e.categoryTag !== params.category) return false;
        if (params.neighborhood && e.neighborhood !== params.neighborhood) return false;
        if (params.hasSpotsOnly && e.spotsRemaining <= 0) return false;
        if (params.q && !e.title.toLowerCase().includes(params.q.toLowerCase())) {
          return false;
        }
        if (params.scope === "mine") {
          return e.viewerStatus === "joined" || e.viewerStatus === "organizer";
        }
        if (params.scope === "past") {
          return Date.parse(e.startsAt) <= Date.now();
        }
        if (params.scope === "upcoming") {
          return Date.parse(e.startsAt) > Date.now();
        }
        return true;
      });
      return {
        data: {
          events: filtered,
          total: filtered.length,
          mapDefaults: base.mapDefaults,
        },
        isDemoFallback: true,
      };
    }

    const qs = new URLSearchParams();
    if (params.q) qs.set("q", params.q);
    if (params.category) qs.set("category", params.category);
    if (params.neighborhood) qs.set("neighborhood", params.neighborhood);
    if (params.scope) qs.set("scope", params.scope);
    if (params.hasSpotsOnly !== undefined) {
      qs.set("hasSpotsOnly", String(params.hasSpotsOnly));
    }
    if (params.accessibility) qs.set("accessibility", params.accessibility);
    if (params.bbox) qs.set("bbox", params.bbox);
    if (params.limit !== undefined) qs.set("limit", String(params.limit));
    if (params.offset !== undefined) qs.set("offset", String(params.offset));

    const queryStr = qs.toString();
    const url = queryStr ? `/api/events?${queryStr}` : "/api/events";

    try {
      const data = await requestJson(url, EventListResponseSchema);
      return { data, isDemoFallback: false };
    } catch (error) {
      if (shouldFallbackToDemo(error)) {
        return { data: getDemoEventList(), isDemoFallback: true };
      }
      throw error;
    }
  },

  async getEventDetail(id: string): Promise<ApiResult<EventDetailResponse>> {
    if (USE_MOCKS_ENV) {
      const found =
        DEMO_EVENTS_DETAILED.find((e) => e.id === id) ?? DEMO_EVENTS_DETAILED[0]!;
      return { data: { event: found }, isDemoFallback: true };
    }
    try {
      const data = await requestJson(
        `/api/events/${encodeURIComponent(id)}`,
        EventDetailResponseSchema,
      );
      return { data, isDemoFallback: false };
    } catch (error) {
      if (shouldFallbackToDemo(error)) {
        const found =
          DEMO_EVENTS_DETAILED.find((e) => e.id === id) ?? DEMO_EVENTS_DETAILED[0]!;
        return { data: { event: found }, isDemoFallback: true };
      }
      throw error;
    }
  },

  async createEvent(
    payload: CreateEventRequest,
  ): Promise<ApiResult<CreateEventResponse>> {
    const data = await requestJson("/api/events", CreateEventResponseSchema, {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return { data, isDemoFallback: false };
  },

  async joinEvent(eventId: string): Promise<ApiResult<EventParticipationResponse>> {
    if (USE_MOCKS_ENV) {
      const evt = DEMO_EVENTS_DETAILED.find((e) => e.id === eventId);
      return {
        data: {
          eventId,
          status: "joined",
          participantCount: (evt?.participantCount ?? 2) + 1,
          spotsRemaining: Math.max(0, (evt?.spotsRemaining ?? 4) - 1),
        },
        isDemoFallback: true,
      };
    }
    const data = await requestJson(
      `/api/events/${encodeURIComponent(eventId)}/join`,
      EventParticipationResponseSchema,
      { method: "POST" },
    );
    return { data, isDemoFallback: false };
  },

  async leaveEvent(eventId: string): Promise<ApiResult<EventParticipationResponse>> {
    if (USE_MOCKS_ENV) {
      const evt = DEMO_EVENTS_DETAILED.find((e) => e.id === eventId);
      return {
        data: {
          eventId,
          status: "left",
          participantCount: Math.max(0, (evt?.participantCount ?? 3) - 1),
          spotsRemaining: (evt?.spotsRemaining ?? 4) + 1,
        },
        isDemoFallback: true,
      };
    }
    const data = await requestJson(
      `/api/events/${encodeURIComponent(eventId)}/leave`,
      EventParticipationResponseSchema,
      { method: "POST" },
    );
    return { data, isDemoFallback: false };
  },

  async listInvitations(
    direction: InvitationDirection = "received",
  ): Promise<ApiResult<InvitationsListResponse>> {
    if (USE_MOCKS_ENV) {
      return { data: DEMO_INVITATIONS, isDemoFallback: true };
    }
    try {
      const data = await requestJson(
        `/api/invitations?direction=${encodeURIComponent(direction)}`,
        InvitationsListResponseSchema,
      );
      return { data, isDemoFallback: false };
    } catch (error) {
      if (shouldFallbackToDemo(error)) {
        return { data: DEMO_INVITATIONS, isDemoFallback: true };
      }
      throw error;
    }
  },

  async respondInvitation(
    invitationId: string,
    action: "accept" | "decline",
  ): Promise<ApiResult<RespondInvitationResponse>> {
    const data = await requestJson(
      `/api/invitations/${encodeURIComponent(invitationId)}/respond`,
      RespondInvitationResponseSchema,
      {
        method: "POST",
        body: JSON.stringify({ action }),
      },
    );
    return { data, isDemoFallback: false };
  },

  async listConnections(): Promise<ApiResult<ConnectionsListResponse>> {
    if (USE_MOCKS_ENV) {
      return { data: DEMO_CONNECTIONS, isDemoFallback: true };
    }
    try {
      const data = await requestJson(
        "/api/connections",
        ConnectionsListResponseSchema,
      );
      return { data, isDemoFallback: false };
    } catch (error) {
      if (shouldFallbackToDemo(error)) {
        return { data: DEMO_CONNECTIONS, isDemoFallback: true };
      }
      throw error;
    }
  },

  async requestConnection(
    targetUserId: string,
  ): Promise<ApiResult<RequestConnectionResponse>> {
    const data = await requestJson(
      "/api/connections/request",
      RequestConnectionResponseSchema,
      {
        method: "POST",
        body: JSON.stringify({ targetUserId }),
      },
    );
    return { data, isDemoFallback: false };
  },

  async respondConnection(
    relationshipId: string,
    action: "accept" | "decline",
  ): Promise<ApiResult<RespondConnectionResponse>> {
    const data = await requestJson(
      `/api/connections/${encodeURIComponent(relationshipId)}/respond`,
      RespondConnectionResponseSchema,
      {
        method: "POST",
        body: JSON.stringify({ action }),
      },
    );
    return { data, isDemoFallback: false };
  },

  /**
   * Calls the real Mode B Planner endpoint POST /api/planner/organize.
   * Only falls back to a clearly-labeled Zod-validated demo plan when
   * the endpoint returns 404 (not mounted yet before T2.2 integration)
   * or when NEXT_PUBLIC_USE_MOCKS=true.
   */
  async organize(
    payload: OrganizeRequestDTO,
  ): Promise<ApiResult<OrganizationPlanDTO>> {
    if (!USE_MOCKS_ENV) {
      try {
        const data = await requestJson(
          "/api/planner/organize",
          OrganizationPlanDTOSchema,
          {
            method: "POST",
            body: JSON.stringify(payload),
          },
        );
        return { data, isDemoFallback: false };
      } catch (error) {
        if (!shouldFallbackToDemo(error)) {
          throw error;
        }
      }
    }

    // Fetch live events if available so demo planner proposals align with real events!
    let liveEvents = DEMO_EVENTS_DETAILED.map(toEventSummary);
    try {
      const evtRes = await this.listEvents({ scope: "upcoming" });
      if (evtRes.data.events.length > 0) {
        liveEvents = evtRes.data.events;
      }
    } catch {
      // Keep synthetic events
    }

    return {
      data: buildDemoOrganizationPlan(payload.objective.objectiveType, liveEvents),
      isDemoFallback: true,
    };
  },

  /**
   * Calls POST /api/planner/proposals/:proposalId/confirm.
   * When the planner route is unavailable (404), callers may display a clear
   * demo confirmation or execute the underlying real Mode A mutation explicitly.
   */
  async confirmProposal(
    proposalId: string,
    body: ConfirmProposalBody = {},
  ): Promise<ApiResult<ConfirmProposalResponse>> {
    const data = await requestJson(
      `/api/planner/proposals/${encodeURIComponent(proposalId)}/confirm`,
      ConfirmProposalResponseSchema,
      {
        method: "POST",
        body: JSON.stringify(body),
      },
    );
    return { data, isDemoFallback: false };
  },
};
