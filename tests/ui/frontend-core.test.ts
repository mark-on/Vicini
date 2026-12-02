import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CAREGIVER_PERMISSION_SCOPES,
  CaregiverSummaryResponseSchema,
  ConnectionsListResponseSchema,
  DailyQuestionTodayResponseSchema,
  EventListResponseSchema,
  GetProfileResponseSchema,
  GetSessionResponseSchema,
  InvitationsListResponseSchema,
  OrganizationPlanDTOSchema,
  SYNTHETIC_CAREGIVER_SUMMARY_INSUFFICIENT_DATA,
  SYNTHETIC_CAREGIVER_SUMMARY_RESPONSE,
  VicIntentKindSchema,
} from "@/contracts";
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
import { viciniApi, ViciniApiError } from "@/lib/api-client";
import {
  formatEventDateTile,
  getFirstName,
  getInitials,
  getTimeGreetingIt,
} from "@/lib/format";
import {
  routeVicMessage,
  VIC_OUT_OF_DOMAIN_REPLY_IT,
} from "@/lib/vic-intent";

describe("Frontend Core — DEC-20 Minimal Vic Router, Event Discovery, Caregiver Contracts", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("routes all six VicIntentKind values and canonical socialGoal requests accurately", () => {
    const activityStarter = routeVicMessage("Trova un'attività per me.");
    expect(VicIntentKindSchema.parse(activityStarter.intentKind)).toBe(
      "organize_request",
    );
    expect(activityStarter).toMatchObject({
      intentKind: "organize_request",
      objectiveType: "discover_activities",
      socialGoal: "balanced_activities",
    });

    const newFriendsStarter = routeVicMessage("Vorrei fare nuove conoscenze.");
    expect(newFriendsStarter).toMatchObject({
      intentKind: "organize_request",
      objectiveType: "discover_activities",
      socialGoal: "meet_new_people_via_events",
    });

    const groupStarter = routeVicMessage("Organizza qualcosa con i miei amici.");
    expect(groupStarter).toMatchObject({
      intentKind: "organize_request",
      objectiveType: "organize_neighbors_activity",
    });

    // Contextual refinements
    expect(routeVicMessage("Mostrami un'altra attività", true)).toEqual({
      intentKind: "refine_previous",
      refinement: "another_activity",
    });
    expect(routeVicMessage("Vorrei qualcosa di più tranquillo", true)).toEqual({
      intentKind: "refine_previous",
      refinement: "calmer_or_familiar",
    });
    expect(routeVicMessage("Ripeti quello che hai detto.", true)).toEqual({
      intentKind: "refine_previous",
      repeatLast: true,
    });

    // Unsupported time-of-day refinement stays honest and local
    const morning = routeVicMessage("Preferirei qualcosa al mattino.", true);
    expect(morning.intentKind).toBe("refine_previous");
    if (morning.intentKind === "refine_previous") {
      expect(morning.unsupportedReason).toBe("time_of_day");
    }

    // Explain proposals
    expect(routeVicMessage("Perché questa proposta?", true).intentKind).toBe(
      "explain_proposals",
    );

    // Static app help
    expect(routeVicMessage("Come funziona Vicini?", false).intentKind).toBe(
      "app_help",
    );

    // Ambiguity
    expect(routeVicMessage("Ciao", false).intentKind).toBe(
      "clarification_needed",
    );

    // Out-of-domain guard
    for (const phrase of [
      "Che tempo fa domani?",
      "Qual è la capitale della Francia?",
      "Come si cucina la pasta?",
      "Quanto fa 25 + 4?",
      "Che film danno in TV stasera?",
    ]) {
      expect(routeVicMessage(phrase, false)).toEqual({
        intentKind: "out_of_domain",
        replyIt: VIC_OUT_OF_DOMAIN_REPLY_IT,
      });
    }
  });

  it("validates official DEC-20 caregiver summary contracts, 8 scopes, and third-party privacy", () => {
    expect(CAREGIVER_PERMISSION_SCOPES).toHaveLength(8);
    expect(() =>
      CaregiverSummaryResponseSchema.parse(SYNTHETIC_CAREGIVER_SUMMARY_RESPONSE),
    ).not.toThrow();
    expect(() =>
      CaregiverSummaryResponseSchema.parse(
        SYNTHETIC_CAREGIVER_SUMMARY_INSUFFICIENT_DATA,
      ),
    ).not.toThrow();

    const serialized = JSON.stringify(SYNTHETIC_CAREGIVER_SUMMARY_RESPONSE);
    expect(serialized).not.toMatch(/Anna|Giuseppe|Carlo|Lucia/);
    expect(serialized).not.toContain("organizerDisplayName");
    expect(serialized).not.toContain("visibleParticipants");

    expect(
      SYNTHETIC_CAREGIVER_SUMMARY_INSUFFICIENT_DATA.sections.recorded_activity_index
        .status,
    ).toBe("insufficient_data");
    expect(
      SYNTHETIC_CAREGIVER_SUMMARY_RESPONSE.sections.synthetic_location.status,
    ).toBe("not_shared");
  });

  it("validates all synthetic preview fixtures against frozen contracts", () => {
    expect(() => GetSessionResponseSchema.parse(DEMO_SESSION)).not.toThrow();
    expect(() => GetProfileResponseSchema.parse(DEMO_PROFILE)).not.toThrow();
    expect(() =>
      DailyQuestionTodayResponseSchema.parse(DEMO_DAILY_QUESTION),
    ).not.toThrow();
    expect(() => EventListResponseSchema.parse(getDemoEventList())).not.toThrow();
    expect(() =>
      ConnectionsListResponseSchema.parse(DEMO_CONNECTIONS),
    ).not.toThrow();
    expect(() =>
      InvitationsListResponseSchema.parse(DEMO_INVITATIONS),
    ).not.toThrow();
  });

  it("formats Italian greetings, names, initials, and Europe/Rome date tiles deterministically", () => {
    expect(getFirstName("Maria Rossi")).toBe("Maria");
    expect(getInitials("Maria Rossi")).toBe("MR");
    expect(getTimeGreetingIt(new Date("2026-12-02T09:00:00"))).toBe(
      "Buongiorno",
    );
    expect(getTimeGreetingIt(new Date("2026-12-02T15:00:00"))).toBe(
      "Buon pomeriggio",
    );
    expect(getTimeGreetingIt(new Date("2026-12-02T20:00:00"))).toBe(
      "Buonasera",
    );
    const tile = formatEventDateTile("2026-12-05T10:00:00Z");
    expect(tile.dayMonth).toBe("5 DIC");
  });

  it("does NOT silently mock Planner or Caregiver on HTTP 404 when NEXT_PUBLIC_USE_MOCKS=false", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("Not Found", { status: 404 })),
    );

    await expect(
      viciniApi.organize({
        objective: {
          objectiveType: "discover_activities",
          socialGoal: "meet_new_people_via_events",
          preferredDayGroup: "any",
          strictTimeConstraint: false,
          maxSelections: 2,
        },
      }),
    ).rejects.toMatchObject({
      name: "ViciniApiError",
      code: "ENDPOINT_UNAVAILABLE",
      status: 404,
    });

    await expect(viciniApi.getCaregiverSummary("usr_maria")).rejects.toMatchObject({
      name: "ViciniApiError",
      code: "ENDPOINT_UNAVAILABLE",
      status: 404,
    });

    await expect(viciniApi.getCaregiverGrants()).rejects.toMatchObject({
      name: "ViciniApiError",
      code: "ENDPOINT_UNAVAILABLE",
      status: 404,
    });
  });

  it("preserves real server HTTP 200 deterministic_fallback plans and handles unauthenticated errors cleanly", async () => {
    const serverFallbackPlan = buildDemoOrganizationPlan(
      "discover_activities",
      DEMO_EVENTS_DETAILED.map(toEventSummary),
    );
    expect(() =>
      OrganizationPlanDTOSchema.parse(serverFallbackPlan),
    ).not.toThrow();

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ ok: true, data: serverFallbackPlan }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    );

    const liveRes = await viciniApi.organize({
      objective: {
        objectiveType: "discover_activities",
        socialGoal: "meet_new_people_via_events",
        preferredDayGroup: "any",
        strictTimeConstraint: false,
        maxSelections: 2,
      },
    });
    expect(liveRes.isDemoFallback).toBe(false);
    expect(liveRes.data.decisionSource).toBe("deterministic_fallback");

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            ok: false,
            error: {
              code: "UNAUTHENTICATED",
              messageIt: "Sessione non attiva.",
            },
          }),
          { status: 401, headers: { "Content-Type": "application/json" } },
        ),
      ),
    );

    await expect(viciniApi.getCaregiverSummary("usr_maria")).rejects.toMatchObject({
      name: "ViciniApiError",
      code: "UNAUTHENTICATED",
      status: 401,
    });

    expect(new ViciniApiError("Errore", 400, "VALIDATION_ERROR").code).toBe(
      "VALIDATION_ERROR",
    );
  });
});
