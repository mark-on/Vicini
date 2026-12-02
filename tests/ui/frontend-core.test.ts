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

describe("Frontend Core — Zod Mocks, Formatting, and Typed API Client", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("validates all synthetic demo fixtures against frozen contracts", () => {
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

  it("produces contract-valid demo organization plans for activities, people, and neighbor drafts", () => {
    const summaries = DEMO_EVENTS_DETAILED.map(toEventSummary);
    const activitiesPlan = buildDemoOrganizationPlan(
      "discover_activities",
      summaries,
    );
    const peoplePlan = buildDemoOrganizationPlan("discover_people", summaries);
    const neighborsPlan = buildDemoOrganizationPlan(
      "organize_neighbors_activity",
      summaries,
    );

    expect(() => OrganizationPlanDTOSchema.parse(activitiesPlan)).not.toThrow();
    expect(() => OrganizationPlanDTOSchema.parse(peoplePlan)).not.toThrow();
    expect(() => OrganizationPlanDTOSchema.parse(neighborsPlan)).not.toThrow();
    expect(activitiesPlan.proposals.length).toBeGreaterThan(0);
    expect(peoplePlan.proposals[0]?.proposalType).toBe("discoverable_person");
    expect(neighborsPlan.proposals[0]?.proposalType).toBe(
      "neighbor_activity_draft",
    );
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

  it("propagates structured backend API errors and only falls back on 404 unavailable endpoints", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            ok: false,
            error: {
              code: "EVENT_FULL",
              messageIt: "Questo evento è al completo.",
            },
          }),
          { status: 409, headers: { "Content-Type": "application/json" } },
        ),
      ),
    );

    await expect(viciniApi.joinEvent("evt_1")).rejects.toMatchObject({
      name: "ViciniApiError",
      code: "EVENT_FULL",
      status: 409,
    });

    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(new Response("Not Found", { status: 404 }))
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              ok: true,
              data: getDemoEventList(),
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          ),
        ),
    );

    const planRes = await viciniApi.organize({
      objective: {
        objectiveType: "discover_activities",
        preferredDayGroup: "any",
        strictTimeConstraint: false,
        maxSelections: 2,
      },
    });
    expect(planRes.isDemoFallback).toBe(true);
    expect(planRes.data.proposals.length).toBeGreaterThan(0);

    expect(new ViciniApiError("Errore", 400, "VALIDATION_ERROR").code).toBe(
      "VALIDATION_ERROR",
    );
  });
});
