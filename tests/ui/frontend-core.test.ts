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
import {
  inferObjectiveFromText,
  routeVicMessage,
  VIC_OUT_OF_DOMAIN_REPLY_IT,
} from "@/lib/vic-intent";

describe("Frontend Core — Strict Domain Router, Event-Centered Discovery, Caregiver Privacy", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("routes activity discovery, event-based new connections, neighbor organization, and maintenance strictly", () => {
    expect(inferObjectiveFromText("Trova attività vicine a me")).toBe(
      "discover_activities",
    );
    expect(inferObjectiveFromText("Cerca eventi vicino a casa")).toBe(
      "discover_activities",
    );

    // "Fai nuove conoscenze" MUST recommend events organically, NEVER discover_people
    expect(inferObjectiveFromText("Fai nuove conoscenze")).toBe(
      "meet_new_people_via_activity",
    );
    expect(
      inferObjectiveFromText("Vorrei conoscere nuove persone tramite un hobby"),
    ).toBe("meet_new_people_via_activity");

    expect(inferObjectiveFromText("Organizza con i miei vicini")).toBe(
      "organize_neighbors_activity",
    );
    expect(
      inferObjectiveFromText("Organizziamo un caffè insieme ai vicini"),
    ).toBe("organize_neighbors_activity");

    expect(
      inferObjectiveFromText("Mantieni i contatti con le mie conoscenze"),
    ).toBe("maintain_relationships");
  });

  it("handles follow-up refinements, unsupported time-of-day requests, repeat, app help, ambiguity, and out-of-domain safely", () => {
    // Supported refinements
    expect(routeVicMessage("Mostrami un'altra attività", true)).toEqual({
      kind: "followup_refinement",
      refinement: "another_activity",
    });
    expect(routeVicMessage("Vorrei qualcosa di più tranquillo", true)).toEqual({
      kind: "followup_refinement",
      refinement: "calmer_or_familiar",
    });
    expect(routeVicMessage("Nel fine settimana", true)).toEqual({
      kind: "followup_refinement",
      refinement: "weekend",
    });

    // Unsupported refinement ("Preferirei qualcosa al mattino.")
    const morning = routeVicMessage("Preferirei qualcosa al mattino.", true);
    expect(morning.kind).toBe("unsupported_refinement");
    if (morning.kind === "unsupported_refinement") {
      expect(morning.reasonCode).toBe("time_of_day");
    }

    // Repeat last assistant response locally
    expect(routeVicMessage("Ripeti quello che hai detto.", true)).toEqual({
      kind: "repeat_last",
    });

    // Static app help locally
    expect(routeVicMessage("Come funziona Vicini?", false).kind).toBe(
      "app_help",
    );
    expect(routeVicMessage("Dove vedo i miei inviti?", false).kind).toBe(
      "app_help",
    );

    // Ambiguous requests ask clarification instead of defaulting to discover_activities
    expect(routeVicMessage("Ciao", false).kind).toBe("clarification_needed");
    expect(routeVicMessage("Dimmi tu", false).kind).toBe(
      "clarification_needed",
    );

    // Out-of-domain requests NEVER call discover_activities and return exact Italian boundary message
    for (const phrase of [
      "Che tempo fa domani?",
      "Qual è la capitale della Francia?",
      "Come si cucina la pasta?",
      "Quanto fa 25 + 4?",
      "Che film danno in TV stasera?",
    ]) {
      const res = routeVicMessage(phrase, false);
      expect(res).toEqual({
        kind: "out_of_domain",
        replyIt: VIC_OUT_OF_DOMAIN_REPLY_IT,
      });
    }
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

  it("does NOT silently mock Planner or Caregiver on HTTP 404 when NEXT_PUBLIC_USE_MOCKS=false", async () => {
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

    await expect(viciniApi.getCaregiverSummary("usr_maria")).rejects.toMatchObject({
      name: "ViciniApiError",
      code: "ENDPOINT_UNAVAILABLE",
      status: 404,
    });
  });

  it("preserves real server HTTP 200 deterministic_fallback plans and handles unauthenticated errors cleanly", async () => {
    const serverFallbackPlan = buildDemoOrganizationPlan(
      "meet_new_people_via_activity",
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
        objectiveType: "meet_new_people_via_activity",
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
