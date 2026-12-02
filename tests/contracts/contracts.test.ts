import { describe, expect, it } from "vitest";
import {
  API_ERROR_CODES,
  API_ERROR_HTTP_STATUS,
  ApiErrorEnvelopeSchema,
  ConnectionsListResponseSchema,
  CreateEventRequestSchema,
  createApiEnvelopeSchema,
  DailyQuestionAnswerRequestSchema,
  DailyQuestionAnswerResponseSchema,
  DailyQuestionTodayResponseSchema,
  errorEnvelope,
  EventDetailDTOSchema,
  EventListQuerySchema,
  EventListResponseSchema,
  EventParticipationResponseSchema,
  GetProfileResponseSchema,
  GetSessionResponseSchema,
  InterestOverrideRequestSchema,
  InvitationsListResponseSchema,
  LLMDecisionDTOSchema,
  MODULE_RESPONSIBILITIES,
  okEnvelope,
  OrganizationPlanDTOSchema,
  OrganizeRequestDTOSchema,
  PlannerContextDTOSchema,
  PUBLIC_VENUE_PRESETS,
  PublicVenuePresetSchema,
  RespondInvitationRequestSchema,
  RespondInvitationResponseSchema,
  ServerPlanningEnvelopeSchema,
  SwitchSessionRequestSchema,
  SYNTHETIC_CONNECTIONS_RESPONSE,
  SYNTHETIC_CREATE_EVENT_REQUEST,
  SYNTHETIC_DAILY_QUESTION_ANSWER_REQUEST,
  SYNTHETIC_DAILY_QUESTION_ANSWER_RESPONSE,
  SYNTHETIC_DAILY_QUESTION_TODAY,
  SYNTHETIC_EVENT_DETAIL,
  SYNTHETIC_EVENT_LIST_RESPONSE,
  SYNTHETIC_INVITATIONS_RESPONSE,
  SYNTHETIC_INTEREST_OVERRIDE_REQUEST,
  SYNTHETIC_LLM_DECISION,
  SYNTHETIC_ORGANIZATION_PLAN_EMPTY,
  SYNTHETIC_ORGANIZATION_PLAN_NEIGHBORS,
  SYNTHETIC_ORGANIZATION_PLAN_READY,
  SYNTHETIC_ORGANIZE_REQUEST,
  SYNTHETIC_PARTICIPATION_RESPONSE,
  SYNTHETIC_PLANNER_CONTEXT,
  SYNTHETIC_PROFILE_RESPONSE,
  SYNTHETIC_RESPOND_INVITATION_REQUEST,
  SYNTHETIC_RESPOND_INVITATION_RESPONSE,
  SYNTHETIC_SERVER_PLANNING_ENVELOPE,
  SYNTHETIC_SESSION_RESPONSE,
  SYNTHETIC_SWITCH_SESSION_REQUEST,
  SYNTHETIC_UPDATE_PROFILE_REQUEST,
  UpdateProfileRequestSchema,
} from "@/contracts";

describe("Shared Contracts & Synthetic Examples", () => {
  it("validates all preset public civic venues", () => {
    expect(PUBLIC_VENUE_PRESETS.length).toBeGreaterThanOrEqual(6);
    for (const venue of PUBLIC_VENUE_PRESETS) {
      expect(PublicVenuePresetSchema.parse(venue)).toEqual(venue);
    }
  });

  it("validates all API error codes and envelope helpers", () => {
    for (const code of API_ERROR_CODES) {
      const status = API_ERROR_HTTP_STATUS[code];
      expect(status).toBeGreaterThanOrEqual(400);
      expect(status).toBeLessThanOrEqual(500);
    }

    const err = errorEnvelope("EVENT_FULL", "Questo evento è al completo.");
    expect(ApiErrorEnvelopeSchema.parse(err)).toEqual(err);

    const sessionEnvelopeSchema = createApiEnvelopeSchema(
      GetSessionResponseSchema,
    );
    const ok = okEnvelope(SYNTHETIC_SESSION_RESPONSE);
    expect(sessionEnvelopeSchema.parse(ok)).toEqual(ok);
    expect(sessionEnvelopeSchema.parse(err)).toEqual(err);
  });

  it("validates session, profile, and interest override synthetic examples", () => {
    expect(GetSessionResponseSchema.parse(SYNTHETIC_SESSION_RESPONSE)).toEqual(
      SYNTHETIC_SESSION_RESPONSE,
    );
    expect(
      SwitchSessionRequestSchema.parse(SYNTHETIC_SWITCH_SESSION_REQUEST),
    ).toEqual(SYNTHETIC_SWITCH_SESSION_REQUEST);
    expect(GetProfileResponseSchema.parse(SYNTHETIC_PROFILE_RESPONSE)).toEqual(
      SYNTHETIC_PROFILE_RESPONSE,
    );
    expect(
      UpdateProfileRequestSchema.parse(SYNTHETIC_UPDATE_PROFILE_REQUEST),
    ).toEqual(SYNTHETIC_UPDATE_PROFILE_REQUEST);
    expect(
      InterestOverrideRequestSchema.parse(SYNTHETIC_INTEREST_OVERRIDE_REQUEST),
    ).toEqual(SYNTHETIC_INTEREST_OVERRIDE_REQUEST);
  });

  it("validates Daily Question contracts and enforces answered vs skipped rules", () => {
    expect(
      DailyQuestionTodayResponseSchema.parse(SYNTHETIC_DAILY_QUESTION_TODAY),
    ).toEqual(SYNTHETIC_DAILY_QUESTION_TODAY);
    expect(
      DailyQuestionAnswerRequestSchema.parse(
        SYNTHETIC_DAILY_QUESTION_ANSWER_REQUEST,
      ),
    ).toEqual(SYNTHETIC_DAILY_QUESTION_ANSWER_REQUEST);
    expect(
      DailyQuestionAnswerResponseSchema.parse(
        SYNTHETIC_DAILY_QUESTION_ANSWER_RESPONSE,
      ),
    ).toEqual(SYNTHETIC_DAILY_QUESTION_ANSWER_RESPONSE);

    const answeredWithoutOption = DailyQuestionAnswerRequestSchema.safeParse({
      questionId: "dq_10",
      scheduledDate: "2026-12-02",
      status: "answered",
    });
    expect(answeredWithoutOption.success).toBe(false);

    const skippedWithOption = DailyQuestionAnswerRequestSchema.safeParse({
      questionId: "dq_10",
      scheduledDate: "2026-12-02",
      status: "skipped",
      selectedOptionId: "dq_10_ceramica",
    });
    expect(skippedWithOption.success).toBe(false);

    const validSkip = DailyQuestionAnswerRequestSchema.safeParse({
      questionId: "dq_10",
      scheduledDate: "2026-12-02",
      status: "skipped",
      selectedOptionId: null,
    });
    expect(validSkip.success).toBe(true);
  });

  it("validates events, map bbox query, participations, connections, and invitations", () => {
    expect(EventListResponseSchema.parse(SYNTHETIC_EVENT_LIST_RESPONSE)).toEqual(
      SYNTHETIC_EVENT_LIST_RESPONSE,
    );
    expect(EventDetailDTOSchema.parse(SYNTHETIC_EVENT_DETAIL)).toEqual(
      SYNTHETIC_EVENT_DETAIL,
    );
    expect(
      CreateEventRequestSchema.parse(SYNTHETIC_CREATE_EVENT_REQUEST),
    ).toEqual(SYNTHETIC_CREATE_EVENT_REQUEST);
    expect(
      EventParticipationResponseSchema.parse(SYNTHETIC_PARTICIPATION_RESPONSE),
    ).toEqual(SYNTHETIC_PARTICIPATION_RESPONSE);
    expect(
      ConnectionsListResponseSchema.parse(SYNTHETIC_CONNECTIONS_RESPONSE),
    ).toEqual(SYNTHETIC_CONNECTIONS_RESPONSE);
    expect(
      InvitationsListResponseSchema.parse(SYNTHETIC_INVITATIONS_RESPONSE),
    ).toEqual(SYNTHETIC_INVITATIONS_RESPONSE);
    expect(
      RespondInvitationRequestSchema.parse(
        SYNTHETIC_RESPOND_INVITATION_REQUEST,
      ),
    ).toEqual(SYNTHETIC_RESPOND_INVITATION_REQUEST);
    expect(
      RespondInvitationResponseSchema.parse(
        SYNTHETIC_RESPOND_INVITATION_RESPONSE,
      ),
    ).toEqual(SYNTHETIC_RESPOND_INVITATION_RESPONSE);

    const validQuery = EventListQuerySchema.parse({
      category: "passeggiate",
      neighborhood: "porta_venezia",
      bbox: "45.44,9.16,45.50,9.24",
      hasSpotsOnly: true,
    });
    expect(validQuery.bbox).toEqual({
      minLat: 45.44,
      minLng: 9.16,
      maxLat: 45.5,
      maxLng: 9.24,
    });

    const invalidBbox = EventListQuerySchema.safeParse({
      bbox: "45.50,9.16,45.44,9.24",
    });
    expect(invalidBbox.success).toBe(false);

    const invalidEventDuration = CreateEventRequestSchema.safeParse({
      ...SYNTHETIC_CREATE_EVENT_REQUEST,
      endsAt: SYNTHETIC_CREATE_EVENT_REQUEST.startsAt,
    });
    expect(invalidEventDuration.success).toBe(false);
  });

  it("validates three-stage planner contracts and enforces closed-world safety rules", () => {
    expect(OrganizeRequestDTOSchema.parse(SYNTHETIC_ORGANIZE_REQUEST)).toEqual(
      SYNTHETIC_ORGANIZE_REQUEST,
    );
    expect(PlannerContextDTOSchema.parse(SYNTHETIC_PLANNER_CONTEXT)).toEqual(
      SYNTHETIC_PLANNER_CONTEXT,
    );
    expect(
      ServerPlanningEnvelopeSchema.parse(SYNTHETIC_SERVER_PLANNING_ENVELOPE),
    ).toEqual(SYNTHETIC_SERVER_PLANNING_ENVELOPE);
    expect(LLMDecisionDTOSchema.parse(SYNTHETIC_LLM_DECISION)).toEqual(
      SYNTHETIC_LLM_DECISION,
    );
    expect(
      OrganizationPlanDTOSchema.parse(SYNTHETIC_ORGANIZATION_PLAN_READY),
    ).toEqual(SYNTHETIC_ORGANIZATION_PLAN_READY);
    expect(
      OrganizationPlanDTOSchema.parse(SYNTHETIC_ORGANIZATION_PLAN_NEIGHBORS),
    ).toEqual(SYNTHETIC_ORGANIZATION_PLAN_NEIGHBORS);
    expect(
      OrganizationPlanDTOSchema.parse(SYNTHETIC_ORGANIZATION_PLAN_EMPTY),
    ).toEqual(SYNTHETIC_ORGANIZATION_PLAN_EMPTY);

    // Outbound PlannerContextDTO must not leak real names or GPS coordinates
    const serializedContext = JSON.stringify(SYNTHETIC_PLANNER_CONTEXT);
    expect(serializedContext).not.toContain("Maria");
    expect(serializedContext).not.toContain("Giuseppe");
    expect(serializedContext).not.toContain("45.47");

    // LLMDecisionDTO must reject prohibited self-assessed `confidence`
    const decisionWithConfidence = LLMDecisionDTOSchema.safeParse({
      ...SYNTHETIC_LLM_DECISION,
      confidence: 0.95,
    });
    expect(decisionWithConfidence.success).toBe(false);

    // LLMDecisionDTO must reject duplicate option tokens
    const duplicateTokens = LLMDecisionDTOSchema.safeParse({
      overallBalanceGoal: "GENTLE_NOVELTY",
      selections: [
        {
          optionToken: "opt_1",
          citedEvidenceIds: ["ev_01"],
          balanceGoal: "COMFORT_AND_FAMILIARITY",
          overrideTopRankReason: "NONE_TOP_RANK",
        },
        {
          optionToken: "opt_1",
          citedEvidenceIds: ["ev_02"],
          balanceGoal: "COMFORT_AND_FAMILIARITY",
          overrideTopRankReason: "NONE_TOP_RANK",
        },
      ],
    });
    expect(duplicateTokens.success).toBe(false);

    // Fallback plan without fallbackReasonCode must fail validation
    const fallbackWithoutReason = OrganizationPlanDTOSchema.safeParse({
      ...SYNTHETIC_ORGANIZATION_PLAN_NEIGHBORS,
      fallbackReasonCode: undefined,
    });
    expect(fallbackWithoutReason.success).toBe(false);
  });

  it("declares module responsibilities for all 7 layers (0..6)", () => {
    const layers = MODULE_RESPONSIBILITIES.map((m) => m.layer);
    expect(layers).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });
});
