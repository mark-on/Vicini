import {
  CaregiverSummaryResponseSchema,
  ConfirmProposalResponseSchema,
  ConnectionsListResponseSchema,
  CreateEventResponseSchema,
  DailyQuestionAnswerResponseSchema,
  DailyQuestionTodayResponseSchema,
  EventDetailResponseSchema,
  EventListResponseSchema,
  EventParticipationResponseSchema,
  GetCaregiverGrantsResponseSchema,
  GetProfileResponseSchema,
  GetSessionResponseSchema,
  InterestOverrideResponseSchema,
  InvitationsListResponseSchema,
  OrganizationPlanDTOSchema,
  RequestConnectionResponseSchema,
  RespondConnectionResponseSchema,
  RespondInvitationResponseSchema,
  SwitchSessionResponseSchema,
  UpdateCaregiverGrantsResponseSchema,
  type ApiErrorCode,
  type CaregiverSummaryResponse,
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
  type GetCaregiverGrantsResponse,
  type GetProfileResponse,
  type GetSessionResponse,
  type InterestOverrideRequest,
  type InterestOverrideResponse,
  type InvitationDirection,
  type InvitationsListResponse,
  type OrganizationPlanDTO,
  type OrganizeRequestDTO,
  type RequestConnectionResponse,
  type RespondConnectionResponse,
  type RespondInvitationResponse,
  type SwitchSessionResponse,
  type UpdateCaregiverGrantsRequest,
  type UpdateCaregiverGrantsResponse,
  type UpdateProfileRequest,
} from "@/contracts";
import type { ZodType } from "zod";
import {
  answerMockDailyQuestion,
  confirmMockProposal,
  createMockEvent,
  DemoMockError,
  getMockCaregiverGrants,
  getMockCaregiverSummary,
  getMockDailyQuestionToday,
  getMockEventDetail,
  getMockProfile,
  getMockSession,
  joinMockEvent,
  leaveMockEvent,
  listMockConnections,
  listMockEvents,
  listMockInvitations,
  organizeMockPlan,
  overrideMockInterest,
  respondMockInvitation,
  switchMockSession,
  updateMockCaregiverGrants,
  updateMockProfile,
} from "@/mocks/mock-store";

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

function runMockOp<T>(fn: () => T): ApiResult<T> {
  try {
    return { data: fn(), isDemoFallback: true };
  } catch (err) {
    if (err instanceof DemoMockError) {
      throw new ViciniApiError(err.message, err.status, err.code);
    }
    throw new ViciniApiError(
      "Operazione dimostrativa non riuscita. Riprova.",
      500,
      "INTERNAL_ERROR",
    );
  }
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
      envelope && "error" in envelope && envelope.error
        ? envelope.error
        : undefined;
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
      return runMockOp(() => getMockSession());
    }
    const data = await requestJson("/api/session", GetSessionResponseSchema);
    return { data, isDemoFallback: false };
  },

  async switchSession(userId: string): Promise<ApiResult<SwitchSessionResponse>> {
    if (isExplicitMockMode()) {
      return runMockOp(() => switchMockSession(userId));
    }
    const data = await requestJson(
      "/api/session/switch",
      SwitchSessionResponseSchema,
      {
        method: "POST",
        body: JSON.stringify({ userId }),
      },
    );
    return { data, isDemoFallback: false };
  },

  async getProfile(): Promise<ApiResult<GetProfileResponse>> {
    if (isExplicitMockMode()) {
      return runMockOp(() => getMockProfile());
    }
    const data = await requestJson(
      "/api/users/me/profile",
      GetProfileResponseSchema,
    );
    return { data, isDemoFallback: false };
  },

  async updateProfile(
    patch: UpdateProfileRequest,
  ): Promise<ApiResult<GetProfileResponse>> {
    if (isExplicitMockMode()) {
      return runMockOp(() => updateMockProfile(patch));
    }
    const data = await requestJson(
      "/api/users/me/profile",
      GetProfileResponseSchema,
      {
        method: "PUT",
        body: JSON.stringify(patch),
      },
    );
    return { data, isDemoFallback: false };
  },

  async overrideInterest(
    payload: InterestOverrideRequest,
  ): Promise<ApiResult<InterestOverrideResponse>> {
    if (isExplicitMockMode()) {
      return runMockOp(() => overrideMockInterest(payload));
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
      return runMockOp(() => getMockDailyQuestionToday());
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
      return runMockOp(() => answerMockDailyQuestion(payload));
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
      return runMockOp(() => listMockEvents(params));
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
      return runMockOp(() => ({ event: getMockEventDetail(id) }));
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
    if (isExplicitMockMode()) {
      return runMockOp(() => createMockEvent(payload));
    }
    const data = await requestJson("/api/events", CreateEventResponseSchema, {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return { data, isDemoFallback: false };
  },

  async joinEvent(eventId: string): Promise<ApiResult<EventParticipationResponse>> {
    if (isExplicitMockMode()) {
      return runMockOp(() => joinMockEvent(eventId));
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
      return runMockOp(() => leaveMockEvent(eventId));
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
      return runMockOp(() => listMockInvitations(direction));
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
    if (isExplicitMockMode()) {
      return runMockOp(() => respondMockInvitation(invitationId, action));
    }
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
      return runMockOp(() => listMockConnections());
    }
    const data = await requestJson(
      "/api/connections",
      ConnectionsListResponseSchema,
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
   * Calls POST /api/planner/organize.
   * When NEXT_PUBLIC_USE_MOCKS=false, HTTP 404 or errors are never silently mocked.
   */
  async organize(
    payload: OrganizeRequestDTO,
  ): Promise<ApiResult<OrganizationPlanDTO>> {
    if (isExplicitMockMode()) {
      return runMockOp(() => organizeMockPlan(payload));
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

  async confirmProposal(
    proposalId: string,
    body: ConfirmProposalBody = {},
  ): Promise<ApiResult<ConfirmProposalResponse>> {
    if (isExplicitMockMode()) {
      return runMockOp(() => confirmMockProposal(proposalId));
    }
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
   * Official DEC-20 Caregiver endpoints (`src/contracts/caregiver.ts`).
   */
  async getCaregiverSummary(
    seniorId: string,
  ): Promise<ApiResult<CaregiverSummaryResponse>> {
    if (isExplicitMockMode()) {
      return runMockOp(() => getMockCaregiverSummary());
    }
    const data = await requestJson(
      `/api/caregiver/summary/${encodeURIComponent(seniorId)}`,
      CaregiverSummaryResponseSchema,
    );
    return { data, isDemoFallback: false };
  },

  async getCaregiverGrants(): Promise<ApiResult<GetCaregiverGrantsResponse>> {
    if (isExplicitMockMode()) {
      return runMockOp(() => getMockCaregiverGrants());
    }
    const data = await requestJson(
      "/api/users/me/caregiver-grants",
      GetCaregiverGrantsResponseSchema,
    );
    return { data, isDemoFallback: false };
  },

  async updateCaregiverGrants(
    payload: UpdateCaregiverGrantsRequest,
  ): Promise<ApiResult<UpdateCaregiverGrantsResponse>> {
    if (isExplicitMockMode()) {
      return runMockOp(() => updateMockCaregiverGrants(payload));
    }
    const data = await requestJson(
      "/api/users/me/caregiver-grants",
      UpdateCaregiverGrantsResponseSchema,
      {
        method: "PUT",
        body: JSON.stringify(payload),
      },
    );
    return { data, isDemoFallback: false };
  },
};
