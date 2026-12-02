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
  CaregiverPermissionGrantsSchema,
  CaregiverSummaryDTOSchema,
  DiscoverablePeopleListResponseSchema,
  type CaregiverPermissionGrants,
  type CaregiverSummaryDTO,
  type DiscoverablePeopleListResponse,
  type UpdateCaregiverPermissionsRequest,
} from "@/lib/caregiver-types";
import {
  buildDemoCaregiverPermissions,
  buildDemoCaregiverSummary,
  buildDemoOrganizationPlan,
  DEMO_CONNECTIONS,
  DEMO_DAILY_QUESTION,
  DEMO_DISCOVERABLE_PEOPLE,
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

export function isExplicitMockMode(): boolean {
  return process.env.NEXT_PUBLIC_USE_MOCKS === "true";
}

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
        "Questo servizio non è ancora attivo sul server.",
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
      err?.messageIt ??
        (response.status === 404
          ? "Questo servizio non è ancora attivo sul server."
          : "Si è verificato un problema imprevisto. Riprova."),
      response.status,
      err?.code ??
        (response.status === 404 ? "ENDPOINT_UNAVAILABLE" : "INTERNAL_ERROR"),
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
    if (isExplicitMockMode()) {
      return { data: DEMO_SESSION, isDemoFallback: true };
    }
    const data = await requestJson("/api/session", GetSessionResponseSchema);
    return { data, isDemoFallback: false };
  },

  async switchSession(userId: string): Promise<ApiResult<SwitchSessionResponse>> {
    if (isExplicitMockMode()) {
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
    if (isExplicitMockMode()) {
      return { data: DEMO_PROFILE, isDemoFallback: true };
    }
    const data = await requestJson("/api/users/me/profile", GetProfileResponseSchema);
    return { data, isDemoFallback: false };
  },

  async updateProfile(
    patch: UpdateProfileRequest,
  ): Promise<ApiResult<GetProfileResponse>> {
    if (isExplicitMockMode()) {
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
    if (isExplicitMockMode()) {
      return {
        data: {
          explicitInterests: DEMO_PROFILE.explicitInterests,
          suppressedTags: payload.action === "suppress" ? [payload.tag] : [],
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
    if (isExplicitMockMode()) {
      return { data: DEMO_DAILY_QUESTION, isDemoFallback: true };
    }
    const data = await requestJson(
      "/api/daily-question/today",
      DailyQuestionTodayResponseSchema,
    );
    return { data, isDemoFallback: false };
  },

  async answerDailyQuestion(
    payload: DailyQuestionAnswerRequest,
  ): Promise<ApiResult<DailyQuestionAnswerResponse>> {
    if (isExplicitMockMode()) {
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
    if (isExplicitMockMode()) {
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

    const data = await requestJson(url, EventListResponseSchema);
    return { data, isDemoFallback: false };
  },

  async getEventDetail(id: string): Promise<ApiResult<EventDetailResponse>> {
    if (isExplicitMockMode()) {
      const found =
        DEMO_EVENTS_DETAILED.find((e) => e.id === id) ?? DEMO_EVENTS_DETAILED[0]!;
      return { data: { event: found }, isDemoFallback: true };
    }
    const data = await requestJson(
      `/api/events/${encodeURIComponent(id)}`,
      EventDetailResponseSchema,
    );
    return { data, isDemoFallback: false };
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
    if (isExplicitMockMode()) {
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
    if (isExplicitMockMode()) {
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
    if (isExplicitMockMode()) {
      return { data: DEMO_INVITATIONS, isDemoFallback: true };
    }
    const data = await requestJson(
      `/api/invitations?direction=${encodeURIComponent(direction)}`,
      InvitationsListResponseSchema,
    );
    return { data, isDemoFallback: false };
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
    if (isExplicitMockMode()) {
      return { data: DEMO_CONNECTIONS, isDemoFallback: true };
    }
    const data = await requestJson(
      "/api/connections",
      ConnectionsListResponseSchema,
    );
    return { data, isDemoFallback: false };
  },

  /**
   * Manual, LLM-independent discoverable people endpoint (consent-filtered server-side).
   * Never fabricates profiles when NEXT_PUBLIC_USE_MOCKS=false.
   */
  async listDiscoverablePeople(): Promise<
    ApiResult<DiscoverablePeopleListResponse>
  > {
    if (isExplicitMockMode()) {
      return {
        data: { people: DEMO_DISCOVERABLE_PEOPLE },
        isDemoFallback: true,
      };
    }
    const data = await requestJson(
      "/api/people/discoverable",
      DiscoverablePeopleListResponseSchema,
    );
    return { data, isDemoFallback: false };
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
   * Calls the live Mode B Planner endpoint POST /api/planner/organize.
   * When NEXT_PUBLIC_USE_MOCKS=false, HTTP 404 or server errors are NEVER
   * silently replaced with simulated proposals; real backend deterministic_fallback
   * responses (HTTP 200) are preserved and rendered transparently.
   */
  async organize(
    payload: OrganizeRequestDTO,
  ): Promise<ApiResult<OrganizationPlanDTO>> {
    if (isExplicitMockMode()) {
      return {
        data: buildDemoOrganizationPlan(
          payload.objective.objectiveType,
          DEMO_EVENTS_DETAILED.map(toEventSummary),
        ),
        isDemoFallback: true,
      };
    }
    const data = await requestJson(
      "/api/planner/organize",
      OrganizationPlanDTOSchema,
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
    );
    return { data, isDemoFallback: false };
  },

  /**
   * Calls POST /api/planner/proposals/:proposalId/confirm.
   * Never silently fakes confirmation when NEXT_PUBLIC_USE_MOCKS=false.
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

  /**
   * Server-authorized Caregiver Summary (P1).
   * Enforces granular grants and ProtectedSection states server-side; never
   * falls back to senior endpoints or localStorage when NEXT_PUBLIC_USE_MOCKS=false.
   */
  async getCaregiverSummary(
    seniorId: string,
  ): Promise<ApiResult<CaregiverSummaryDTO>> {
    if (isExplicitMockMode()) {
      return {
        data: buildDemoCaregiverSummary(),
        isDemoFallback: true,
      };
    }
    const data = await requestJson(
      `/api/caregiver/summary/${encodeURIComponent(seniorId)}`,
      CaregiverSummaryDTOSchema,
    );
    return { data, isDemoFallback: false };
  },

  async getCaregiverPermissions(): Promise<ApiResult<CaregiverPermissionGrants>> {
    if (isExplicitMockMode()) {
      return {
        data: buildDemoCaregiverPermissions(),
        isDemoFallback: true,
      };
    }
    const data = await requestJson(
      "/api/caregiver/permissions",
      CaregiverPermissionGrantsSchema,
    );
    return { data, isDemoFallback: false };
  },

  async updateCaregiverPermissions(
    payload: UpdateCaregiverPermissionsRequest,
  ): Promise<ApiResult<CaregiverPermissionGrants>> {
    if (isExplicitMockMode()) {
      return {
        data: {
          ...buildDemoCaregiverPermissions(),
          scopes: payload.scopes,
        },
        isDemoFallback: true,
      };
    }
    const data = await requestJson(
      "/api/caregiver/permissions",
      CaregiverPermissionGrantsSchema,
      {
        method: "PUT",
        body: JSON.stringify(payload),
      },
    );
    return { data, isDemoFallback: false };
  },

  async revokeCaregiverRelationship(
    relationshipId: string,
  ): Promise<ApiResult<{ revoked: true }>> {
    if (isExplicitMockMode()) {
      return { data: { revoked: true }, isDemoFallback: true };
    }
    await requestJson(
      `/api/caregiver/relationships/${encodeURIComponent(relationshipId)}`,
      CaregiverPermissionGrantsSchema,
      { method: "DELETE" },
    );
    return { data: { revoked: true }, isDemoFallback: false };
  },
};
