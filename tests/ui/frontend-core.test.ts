import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CAREGIVER_PERMISSION_SCOPES,
  CaregiverSummaryResponseSchema,
  ConnectionsListResponseSchema,
  CreateEventRequestSchema,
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
import { resetDemoMockStore } from "@/mocks/mock-store";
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
import {
  applyDraftCorrection,
  buildValidatedCreateEventPayload,
  createDraftFromRequest,
  getNextMissingDraftField,
  romeLocalToIso,
} from "@/lib/vic-event-draft";

describe("Frontend Core — DEC-20 Vic Router, Event Drafts, Stateful Mocks, Caregiver Contracts", () => {
  beforeEach(() => {
    resetDemoMockStore();
    vi.unstubAllEnvs();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it("distinguishes explicit event creation from LLM recommendations and preserves precedence", () => {
    // Workflow A: Generic recommendation requests -> LLM Organizer
    const forMe = routeVicMessage("Organizza qualcosa per me.");
    expect(VicIntentKindSchema.parse(forMe.intentKind)).toBe("organize_request");
    expect(forMe).toMatchObject({
      intentKind: "organize_request",
      workflow: "llm_organizer",
      objectiveType: "discover_activities",
      socialGoal: "balanced_activities",
    });

    // Even when a draft is active, "Organizza qualcosa per me." breaks out to LLM Organizer
    expect(routeVicMessage("Organizza qualcosa per me.", false, true)).toMatchObject({
      intentKind: "organize_request",
      workflow: "llm_organizer",
      objectiveType: "discover_activities",
    });

    const activityStarter = routeVicMessage("Trova un'attività per me.");
    expect(activityStarter).toMatchObject({
      intentKind: "organize_request",
      workflow: "llm_organizer",
      objectiveType: "discover_activities",
      socialGoal: "balanced_activities",
    });

    const newFriendsStarter = routeVicMessage("Vorrei fare nuove conoscenze.");
    expect(newFriendsStarter).toMatchObject({
      intentKind: "organize_request",
      workflow: "llm_organizer",
      objectiveType: "discover_activities",
      socialGoal: "meet_new_people_via_events",
    });

    const groupStarter = routeVicMessage("Organizza qualcosa con i miei amici.");
    expect(groupStarter).toMatchObject({
      intentKind: "organize_request",
      workflow: "llm_organizer",
      objectiveType: "organize_neighbors_activity",
    });

    // Workflow B: Explicit user-directed event creation beats time-of-day regex!
    const cardsReq = routeVicMessage(
      "Organizza una partita a carte domani alle 15.",
      false,
      false,
    );
    expect(cardsReq).toEqual({
      intentKind: "organize_request",
      workflow: "user_event_draft",
      draftAction: "start",
    });

    const lunchReq = routeVicMessage(
      "Vorrei creare un pranzo con i miei amici domenica.",
      false,
      false,
    );
    expect(lunchReq).toEqual({
      intentKind: "organize_request",
      workflow: "user_event_draft",
      draftAction: "start",
    });

    // Correction during active draft beats unsupported time_of_day filter!
    const timeCorrection = routeVicMessage("No, preferisco alle 16.", false, true);
    expect(timeCorrection).toEqual({
      intentKind: "organize_request",
      workflow: "user_event_draft",
      draftAction: "update",
    });

    // Unsupported time-of-day refinement STILL works on generic recommendation plans
    const morning = routeVicMessage("Preferirei qualcosa al mattino.", true, false);
    expect(morning.intentKind).toBe("refine_previous");
    if (morning.intentKind === "refine_previous") {
      expect(morning.unsupportedReason).toBe("time_of_day");
    }

    // Contextual refinements
    expect(routeVicMessage("Mostrami un'altra attività", true, false)).toEqual({
      intentKind: "refine_previous",
      refinement: "another_activity",
    });
    expect(routeVicMessage("Vorrei qualcosa di più tranquillo", true, false)).toEqual({
      intentKind: "refine_previous",
      refinement: "calmer_or_familiar",
    });
    expect(routeVicMessage("Ripeti quello che hai detto.", true, true)).toEqual({
      intentKind: "refine_previous",
      repeatLast: true,
    });

    // Explain proposals & static app help & ambiguity & out-of-domain
    expect(routeVicMessage("Perché questa proposta?", true).intentKind).toBe(
      "explain_proposals",
    );
    expect(routeVicMessage("Come funziona Vicini?", false).intentKind).toBe(
      "app_help",
    );
    expect(routeVicMessage("Ciao", false).intentKind).toBe(
      "clarification_needed",
    );

    for (const phrase of [
      "Che tempo fa domani?",
      "Qual è la capitale della Francia?",
      "Come si cucina la pasta?",
      "Quanto fa 25 + 4?",
      "Che film danno in TV stasera?",
    ]) {
      expect(routeVicMessage(phrase, false, true)).toEqual({
        intentKind: "out_of_domain",
        replyIt: VIC_OUT_OF_DOMAIN_REPLY_IT,
      });
    }
  });

  it("starts a bowling draft from the activity name and keeps the selected activity", () => {
    const request = "Giocare a Bowling";
    expect(routeVicMessage(request)).toEqual({
      intentKind: "organize_request",
      workflow: "user_event_draft",
      draftAction: "start",
    });
    const { draft } = createDraftFromRequest(request, DEMO_CONNECTIONS.accepted);
    expect(draft.title).toBe("Partita a bowling");
    expect(draft.venueId).toBeNull();
    expect(getNextMissingDraftField(draft)).toBe("dateStr");
    expect(routeVicMessage("Organizza una partita a bowling")).toMatchObject({
      workflow: "user_event_draft",
    });
  });

  it("rejects today and past dates in an event draft without replacing an accepted date", () => {
    const now = new Date("2026-12-02T10:00:00.000Z");
    const rejected = createDraftFromRequest("Organizza una partita a carte oggi alle 15", [], now);
    expect(rejected.rejectedDate).toBe(true);
    expect(rejected.draft.dateStr).toBeNull();
    const tomorrow = createDraftFromRequest("Organizza una partita a carte domani alle 15", [], now);
    expect(tomorrow.draft.dateStr).toBe("2026-12-03");
    expect(applyDraftCorrection(tomorrow.draft, "2026-12-01", [], now)).toMatchObject({
      draft: tomorrow.draft,
      updated: false,
      rejectedDate: true,
    });
  });

  it("extracts, preserves, corrects, and validates conversational event drafts in Europe/Rome", () => {
    // Fixed reference instant: Wednesday 2 Dec 2026 14:00 Europe/Rome (CET = UTC+1)
    const refNow = new Date("2026-12-02T13:00:00.000Z");

    // Scenario 1: "Organizza una partita a carte domani alle 15."
    const { draft: cardsDraft } = createDraftFromRequest(
      "Organizza una partita a carte domani alle 15.",
      DEMO_CONNECTIONS.accepted,
      refNow,
    );
    expect(cardsDraft.title).toBe("Partita a carte");
    expect(cardsDraft.categoryTag).toBe("giochi_carte");
    expect(cardsDraft.dateStr).toBe("2026-12-03");
    expect(cardsDraft.startTime).toBe("15:00");
    expect(cardsDraft.venueId).toBeNull();
    expect(getNextMissingDraftField(cardsDraft)).toBe("venueId");

    // Scenario 2: "No, preferisco alle 16." updates time without losing title or date
    const { draft: correctedCards, updated } = applyDraftCorrection(
      cardsDraft,
      "No, preferisco alle 16.",
      DEMO_CONNECTIONS.accepted,
      refNow,
    );
    expect(updated).toBe(true);
    expect(correctedCards.title).toBe("Partita a carte");
    expect(correctedCards.dateStr).toBe("2026-12-03");
    expect(correctedCards.startTime).toBe("16:00");
    expect(getNextMissingDraftField(correctedCards)).toBe("venueId");

    // Rejects private home venue without fabricating a public venue
    const { draft: afterHomeAttempt, rejectedPrivateVenue } = applyDraftCorrection(
      correctedCards,
      "Facciamo a casa mia",
      DEMO_CONNECTIONS.accepted,
      refNow,
    );
    expect(rejectedPrivateVenue).toBe(true);
    expect(afterHomeAttempt.venueId).toBeNull();

    // Selecting an authorized public venue makes the draft ready_to_confirm
    const { draft: readyCards } = applyDraftCorrection(
      afterHomeAttempt,
      "Al Centro Civico Via Melzo",
      DEMO_CONNECTIONS.accepted,
      refNow,
    );
    expect(readyCards.venueId).toBe("venue_pv_melzo");
    expect(readyCards.status).toBe("ready_to_confirm");

    const validated = buildValidatedCreateEventPayload(readyCards, refNow);
    expect(validated.ok).toBe(true);
    if (validated.ok) {
      expect(() => CreateEventRequestSchema.parse(validated.payload)).not.toThrow();
      expect(validated.payload.title).toBe("Partita a carte");
      expect(validated.payload.venueId).toBe("venue_pv_melzo");
      // 16:00 CET (UTC+1) -> 15:00:00.000Z
      expect(validated.payload.startsAt).toBe("2026-12-03T15:00:00.000Z");
      expect(validated.payload.endsAt).toBe("2026-12-03T16:30:00.000Z");
    }

    // Scenario 3: "Vorrei creare un pranzo con i miei amici domenica."
    const { draft: lunchDraft } = createDraftFromRequest(
      "Vorrei creare un pranzo con i miei amici domenica.",
      DEMO_CONNECTIONS.accepted,
      refNow,
    );
    expect(lunchDraft.title).toContain("Pranzo");
    expect(lunchDraft.categoryTag).toBe("cucina_conviviale");
    expect(lunchDraft.dateStr).toBe("2026-12-06"); // Sunday after Wed 2 Dec 2026
    expect(lunchDraft.startTime).toBeNull();
    expect(lunchDraft.inviteConnectionIds).toEqual(["usr_giuseppe", "usr_anna"]);
    expect(getNextMissingDraftField(lunchDraft)).toBe("startTime");

    // DST verification for Europe/Rome: summer CEST (+02:00) vs winter CET (+01:00)
    expect(romeLocalToIso("2026-07-05", "16:00")).toBe("2026-07-05T14:00:00.000Z");
    expect(romeLocalToIso("2026-12-05", "16:00")).toBe("2026-12-05T15:00:00.000Z");
  });

  it("supports consistent stateful event creation and invitation acceptance in explicit mock mode", async () => {
    vi.stubEnv("NEXT_PUBLIC_USE_MOCKS", "true");

    // 1. Accept received invitation in explicit mock mode
    const beforeInv = await viciniApi.listInvitations("received");
    expect(beforeInv.isDemoFallback).toBe(true);
    expect(beforeInv.data.invitations.filter((i) => i.status === "pending")).toHaveLength(1);

    const acceptRes = await viciniApi.respondInvitation("inv_demo_1", "accept");
    expect(acceptRes.isDemoFallback).toBe(true);
    expect(acceptRes.data.status).toBe("accepted");
    expect(acceptRes.data.eventId).toBe("evt_demo_painting");

    // Pending invitations drop to 0 and accepted event now appears in scope: "mine"
    const afterInv = await viciniApi.listInvitations("received");
    expect(afterInv.data.invitations.filter((i) => i.status === "pending")).toHaveLength(0);

    const mineAfterAccept = await viciniApi.listEvents({ scope: "mine" });
    expect(mineAfterAccept.data.events.some((e) => e.id === "evt_demo_painting")).toBe(true);

    // Duplicate response is cleanly rejected (409 ALREADY_JOINED)
    await expect(
      viciniApi.respondInvitation("inv_demo_1", "accept"),
    ).rejects.toMatchObject({
      name: "ViciniApiError",
      status: 409,
      code: "ALREADY_JOINED",
    });

    // 2. Create event in explicit mock mode and confirm Eventi state updates
    const createdRes = await viciniApi.createEvent({
      title: "Partita a carte in compagnia",
      description: "Incontro pomeridiano di carte al Centro Civico Via Melzo.",
      categoryTag: "giochi_carte",
      secondaryTags: [],
      venueId: "venue_pv_melzo",
      startsAt: new Date(Date.now() + 5 * 86_400_000).toISOString(),
      endsAt: new Date(Date.now() + 5 * 86_400_000 + 90 * 60_000).toISOString(),
      maxParticipants: 6,
      accessibilityTags: ["senza_barriere", "posti_a_sedere"],
      inviteConnectionIds: ["usr_giuseppe"],
    });
    expect(createdRes.isDemoFallback).toBe(true);
    expect(createdRes.data.event.viewerStatus).toBe("organizer");
    expect(createdRes.data.invitationsCreated).toBe(1);

    const mineAfterCreate = await viciniApi.listEvents({ scope: "mine" });
    expect(
      mineAfterCreate.data.events.some((e) => e.id === createdRes.data.event.id),
    ).toBe(true);
  });

  it("never fakes success on HTTP failures for createEvent, respondInvitation, Planner, or Caregiver when NEXT_PUBLIC_USE_MOCKS=false", async () => {
    vi.stubEnv("NEXT_PUBLIC_USE_MOCKS", "false");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("Not Found", { status: 404 })),
    );

    await expect(
      viciniApi.respondInvitation("inv_real_1", "accept"),
    ).rejects.toMatchObject({
      name: "ViciniApiError",
      code: "ENDPOINT_UNAVAILABLE",
      status: 404,
    });

    await expect(
      viciniApi.createEvent({
        title: "Partita a carte",
        description: "Incontro pomeridiano di carte al Centro Civico.",
        categoryTag: "giochi_carte",
        secondaryTags: [],
        venueId: "venue_pv_melzo",
        startsAt: "2026-12-20T15:00:00.000Z",
        endsAt: "2026-12-20T16:30:00.000Z",
        maxParticipants: 6,
        accessibilityTags: ["senza_barriere"],
      }),
    ).rejects.toMatchObject({
      name: "ViciniApiError",
      code: "ENDPOINT_UNAVAILABLE",
      status: 404,
    });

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

  it("preserves real server HTTP 200 deterministic_fallback plans and handles unauthenticated errors cleanly", async () => {
    vi.stubEnv("NEXT_PUBLIC_USE_MOCKS", "false");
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
          {
            status: 401,
            headers: { "Content-Type": "application/json" },
          },
        ),
      ),
    );

    await expect(viciniApi.getProfile()).rejects.toThrow(ViciniApiError);
  });
});
