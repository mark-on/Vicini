import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ConnectionsListResponseSchema,
  DailyQuestionTodayResponseSchema,
  EventListResponseSchema,
  GetProfileResponseSchema,
  GetSessionResponseSchema,
  InvitationsListResponseSchema,
  OrganizationPlanDTOSchema,
} from "@/contracts";
import { CaregiverSummaryDTOSchema } from "@/lib/caregiver-types";
import {
  buildDemoCaregiverSummary,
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

describe("Frontend Core — Contracts, Strict API Client, and Caregiver ProtectedSections", () => {
  afterEach(() => {
    vi.restoreAllMocks();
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

  it("validates Caregiver ProtectedSection states (not_shared, insufficient_data, available) and 28-day indicator", () => {
    const base = buildDemoCaregiverSummary();
    expect(() => CaregiverSummaryDTOSchema.parse(base)).not.toThrow();

    const mixedStates = CaregiverSummaryDTOSchema.parse({
      ...base,
      upcomingEvents: { status: "not_shared", reasonIt: "Disattivato" },
      recordedSocialActivity: {
        status: "insufficient_data",
        reasonIt: "Meno di 7 giorni di cronologia",
      },
    });
    expect(mixedStates.upcomingEvents.status).toBe("not_shared");
    expect(mixedStates.recordedSocialActivity.status).toBe("insufficient_data");
    if (base.recordedSocialActivity.status === "available") {
      expect(base.recordedSocialActivity.data.referencePeriodDays).toBe(28);
      expect(base.recordedSocialActivity.data.confirmedActivitiesCount).toBe(3);
    }
  });

  it("formats Italian greetings, names, initials, and date tiles", () => {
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
    expect(tile.dayMonth).toContain("DIC");
  });

  it("does NOT silently mock Planner, People, or Caregiver on HTTP 404 when NEXT_PUBLIC_USE_MOCKS=false", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("Not Found", { status: 404 })),
    );

    await expect(
      viciniApi.organize({
        objective: {
          objectiveType: "discover_activities",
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

    await expect(viciniApi.listDiscoverablePeople()).rejects.toMatchObject({
      name: "ViciniApiError",
      code: "ENDPOINT_UNAVAILABLE",
      status: 404,
    });

    await expect(viciniApi.getCaregiverSummary("usr_maria")).rejects.toMatchObject({
      name: "ViciniApiError",
      code: "ENDPOINT_UNAVAILABLE",
      status: 404,
    });
  });

  it("preserves real server HTTP 200 deterministic_fallback plans and propagates structured errors", async () => {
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
              code: "CAREGIVER_PERMISSION_REVOKED",
              messageIt: "Accesso revocato.",
            },
          }),
          { status: 403, headers: { "Content-Type": "application/json" } },
        ),
      ),
    );

    await expect(viciniApi.getCaregiverSummary("usr_maria")).rejects.toMatchObject({
      name: "ViciniApiError",
      code: "CAREGIVER_PERMISSION_REVOKED",
      status: 403,
    });

    expect(new ViciniApiError("Errore", 400, "VALIDATION_ERROR").code).toBe(
      "VALIDATION_ERROR",
    );
  });
});
