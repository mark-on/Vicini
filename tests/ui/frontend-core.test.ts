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
import { inferObjectiveFromText } from "@/lib/vic-intent";

describe("Frontend Core — Intent Classification, Privacy Boundaries, and Strict API Client", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("classifies Italian Vic utterances accurately across nearby activities, discovering people, and neighbor organization", () => {
    // Nearby activities (must NOT be hijacked by "vicin*")
    expect(inferObjectiveFromText("Trova attività vicine a me")).toBe(
      "discover_activities",
    );
    expect(inferObjectiveFromText("Cerca eventi vicino a casa")).toBe(
      "discover_activities",
    );
    expect(inferObjectiveFromText("Cosa c'è qui vicino oggi?")).toBe(
      "discover_activities",
    );
    expect(
      inferObjectiveFromText("Vorrei fare una passeggiata tranquilla in zona"),
    ).toBe("discover_activities");

    // Discovering new people (including ambiguous "persone vicine a me")
    expect(inferObjectiveFromText("Scopri persone affini")).toBe(
      "discover_people",
    );
    expect(inferObjectiveFromText("Trova persone vicine a me")).toBe(
      "discover_people",
    );
    expect(
      inferObjectiveFromText("Vorrei conoscere nuove persone nel quartiere"),
    ).toBe("discover_people");
    expect(inferObjectiveFromText("Vorrei fare amicizia con qualcuno")).toBe(
      "discover_people",
    );

    // Explicit organization with existing neighbors
    expect(inferObjectiveFromText("Organizza con i miei vicini")).toBe(
      "organize_neighbors_activity",
    );
    expect(
      inferObjectiveFromText("Organizziamo un caffè insieme ai vicini"),
    ).toBe("organize_neighbors_activity");
    expect(
      inferObjectiveFromText("Invita i miei vicini a una passeggiata"),
    ).toBe("organize_neighbors_activity");
    expect(inferObjectiveFromText("Trova attività per i miei vicini")).toBe(
      "organize_neighbors_activity",
    );

    // Additional closed-world intents
    expect(
      inferObjectiveFromText("Mantieni i contatti con le mie conoscenze"),
    ).toBe("maintain_relationships");
    expect(inferObjectiveFromText("Nuovi hobby per incontrare persone")).toBe(
      "meet_new_people_via_activity",
    );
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

  it("enforces Caregiver ProtectedSection states, 28-day indicator, and zero third-party/organizer PII", () => {
    const base = buildDemoCaregiverSummary();
    expect(() => CaregiverSummaryDTOSchema.parse(base)).not.toThrow();

    const serialized = JSON.stringify(base);
    expect(serialized).not.toMatch(/Anna|Giuseppe|Carlo|Lucia/);
    expect(serialized).not.toContain("organizerDisplayName");
    expect(serialized).not.toContain("visibleParticipants");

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

  it("preserves real server HTTP 200 deterministic_fallback plans and handles unauthenticated/revoked errors cleanly", async () => {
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
