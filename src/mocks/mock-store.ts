import { EVENT_CREATION_DATE_MESSAGE, isEventCreationDateAllowed } from "@/lib/event-date";
import {
  ConfirmProposalResponseSchema,
  CreateEventRequestSchema,
  CreateEventResponseSchema,
  EventDetailDTOSchema,
  EventListResponseSchema,
  getPublicVenueById,
  PUBLIC_NEIGHBORHOOD_MAP_CENTERS,
  RespondInvitationResponseSchema,
  SYNTHETIC_CAREGIVER_SUMMARY_RESPONSE,
  SYNTHETIC_GET_CAREGIVER_GRANTS_RESPONSE,
  type ApiErrorCode,
  type CaregiverSummaryResponse,
  type ConfirmProposalResponse,
  type ConnectionsListResponse,
  type CreateEventRequest,
  type CreateEventResponse,
  type DailyQuestionAnswerRequest,
  type DailyQuestionAnswerResponse,
  type DailyQuestionTodayResponse,
  type EventDetailDTO,
  type EventInvitationDTO,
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
  type RespondInvitationResponse,
  type SessionUserDTO,
  type SwitchSessionResponse,
  type UpdateCaregiverGrantsRequest,
  type UpdateCaregiverGrantsResponse,
  type UpdateProfileRequest,
} from "@/contracts";
import {
  buildDemoOrganizationPlan,
  DEMO_CONNECTIONS,
  DEMO_DAILY_QUESTION,
  DEMO_EVENTS_DETAILED,
  DEMO_INVITATIONS,
  DEMO_PROFILE,
  DEMO_SESSION,
  toEventSummary,
} from "./demo-data";

/**
 * Isolated session-local synthetic state store used EXCLUSIVELY when
 * `NEXT_PUBLIC_USE_MOCKS=true`. Never imported or invoked on real API paths.
 */
interface DemoMockStoreState {
  activeUser: SessionUserDTO;
  profile: GetProfileResponse;
  dailyQuestion: DailyQuestionTodayResponse;
  events: EventDetailDTO[];
  invitations: EventInvitationDTO[];
  connections: ConnectionsListResponse;
  caregiverSummary: CaregiverSummaryResponse;
  caregiverGrants: GetCaregiverGrantsResponse;
  confirmedProposalIds: Map<string, ConfirmProposalResponse>;
  lastPlans: OrganizationPlanDTO[];
  seq: number;
}

function deepClone<T>(val: T): T {
  return JSON.parse(JSON.stringify(val)) as T;
}

function createFreshStore(): DemoMockStoreState {
  const defaultPersona = DEMO_SESSION.demoPersonas[0]!;
  const initialActive: SessionUserDTO = DEMO_SESSION.activeUser ?? {
    userId: defaultPersona.userId,
    displayName: defaultPersona.displayName,
    role: defaultPersona.role,
    timezone: "Europe/Rome",
    neighborhood: defaultPersona.neighborhood,
  };

  return {
    activeUser: deepClone(initialActive),
    profile: deepClone(DEMO_PROFILE),
    dailyQuestion: deepClone(DEMO_DAILY_QUESTION),
    events: deepClone(DEMO_EVENTS_DETAILED),
    invitations: deepClone(DEMO_INVITATIONS.invitations),
    connections: deepClone(DEMO_CONNECTIONS),
    caregiverSummary: deepClone(SYNTHETIC_CAREGIVER_SUMMARY_RESPONSE),
    caregiverGrants: deepClone(SYNTHETIC_GET_CAREGIVER_GRANTS_RESPONSE),
    confirmedProposalIds: new Map(),
    lastPlans: [],
    seq: 1,
  };
}

let store: DemoMockStoreState = createFreshStore();

export function resetDemoMockStore(): void {
  store = createFreshStore();
}

export class DemoMockError extends Error {
  public readonly status: number;
  public readonly code: ApiErrorCode;

  constructor(messageIt: string, status: number, code: ApiErrorCode) {
    super(messageIt);
    this.name = "DemoMockError";
    this.status = status;
    this.code = code;
  }
}

export function getMockSession(): GetSessionResponse {
  return {
    ...deepClone(DEMO_SESSION),
    activeUser: deepClone(store.activeUser),
  };
}

export function switchMockSession(userId: string): SwitchSessionResponse {
  const persona =
    DEMO_SESSION.demoPersonas.find((p) => p.userId === userId) ??
    DEMO_SESSION.demoPersonas[0]!;
  store.activeUser = {
    userId: persona.userId,
    displayName: persona.displayName,
    role: persona.role,
    timezone: "Europe/Rome",
    neighborhood: persona.neighborhood,
  };
  return { activeUser: deepClone(store.activeUser) };
}

export function getMockProfile(): GetProfileResponse {
  return deepClone(store.profile);
}

export function updateMockProfile(
  patch: UpdateProfileRequest,
): GetProfileResponse {
  store.profile = {
    ...store.profile,
    profile: {
      ...store.profile.profile,
      neighborhood: patch.neighborhood ?? store.profile.profile.neighborhood,
      noveltyPreference:
        patch.noveltyPreference ?? store.profile.profile.noveltyPreference,
      socialActivityPace:
        patch.socialActivityPace ?? store.profile.profile.socialActivityPace,
      requiresStepFreeAccess:
        patch.requiresStepFreeAccess ??
        store.profile.profile.requiresStepFreeAccess,
      discoverable: patch.discoverable ?? store.profile.profile.discoverable,
      showInEventLists:
        patch.showInEventLists ?? store.profile.profile.showInEventLists,
      allowGroupPlanningInterests:
        patch.allowGroupPlanningInterests ??
        store.profile.profile.allowGroupPlanningInterests,
      allowGroupPlanningAvailability:
        patch.allowGroupPlanningAvailability ??
        store.profile.profile.allowGroupPlanningAvailability,
      bioIt: patch.bioIt ?? store.profile.profile.bioIt,
      updatedAt: new Date().toISOString(),
    },
    explicitInterests:
      patch.explicitInterests ?? store.profile.explicitInterests,
    availabilities: patch.availabilities ?? store.profile.availabilities,
  };
  return deepClone(store.profile);
}

export function overrideMockInterest(
  payload: InterestOverrideRequest,
): InterestOverrideResponse {
  return {
    explicitInterests: deepClone(store.profile.explicitInterests),
    suppressedTags: payload.action === "suppress" ? [payload.tag] : [],
    effectiveWeights: deepClone(store.profile.effectiveWeights),
  };
}

export function getMockDailyQuestionToday(): DailyQuestionTodayResponse {
  return deepClone(store.dailyQuestion);
}

export function answerMockDailyQuestion(
  payload: DailyQuestionAnswerRequest,
): DailyQuestionAnswerResponse {
  const chosen = store.dailyQuestion.question?.options.find(
    (o) => o.optionId === payload.selectedOptionId,
  );
  store.dailyQuestion = {
    ...store.dailyQuestion,
    status: payload.status,
    selectedOptionId: payload.selectedOptionId ?? null,
  };
  return {
    recorded: true,
    idempotentReplay: false,
    revisionApplied: Boolean(payload.allowRevision),
    status: payload.status,
    affectedInterests: chosen
      ? chosen.interestMappings.map((m) => m.tag)
      : [],
  };
}

export function listMockEvents(params: {
  q?: string;
  category?: string;
  neighborhood?: string;
  scope?: "upcoming" | "past" | "mine";
  hasSpotsOnly?: boolean;
  accessibility?: string;
}): EventListResponse {
  const summaries = store.events.map(toEventSummary);
  const now = Date.now();
  const filtered = summaries
    .filter((e) => {
      if (params.category && e.categoryTag !== params.category) return false;
      if (params.neighborhood && e.neighborhood !== params.neighborhood) {
        return false;
      }
      if (params.hasSpotsOnly && e.spotsRemaining <= 0) return false;
      if (
        params.accessibility &&
        !e.accessibilityTags.includes(
          params.accessibility as EventDetailDTO["accessibilityTags"][number],
        )
      ) {
        return false;
      }
      if (
        params.q &&
        !e.title.toLowerCase().includes(params.q.toLowerCase()) &&
        !e.venueName.toLowerCase().includes(params.q.toLowerCase())
      ) {
        return false;
      }
      if (params.scope === "mine") {
        return e.viewerStatus === "joined" || e.viewerStatus === "organizer";
      }
      if (params.scope === "past") {
        return Date.parse(e.startsAt) <= now;
      }
      if (params.scope === "upcoming") {
        return Date.parse(e.startsAt) > now;
      }
      return true;
    })
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));

  return EventListResponseSchema.parse({
    events: filtered,
    total: filtered.length,
    mapDefaults: PUBLIC_NEIGHBORHOOD_MAP_CENTERS.porta_venezia,
  });
}

export function getMockEventDetail(id: string): EventDetailDTO {
  const found = store.events.find((e) => e.id === id);
  if (!found) {
    throw new DemoMockError("Evento non trovato.", 404, "RESOURCE_NOT_FOUND");
  }
  return deepClone(found);
}

export function createMockEvent(
  payload: CreateEventRequest,
): CreateEventResponse {
  const parsed = CreateEventRequestSchema.safeParse(payload);
  if (!parsed.success) {
    throw new DemoMockError(
      parsed.error.issues[0]?.message ?? "Dati dell'evento non validi.",
      400,
      "VALIDATION_ERROR",
    );
  }
  const input = parsed.data;
  if (!isEventCreationDateAllowed(new Date(input.startsAt))) {
    throw new DemoMockError(EVENT_CREATION_DATE_MESSAGE, 409, "EVENT_ALREADY_STARTED");
  }
  const venue = getPublicVenueById(input.venueId);
  if (!venue) {
    throw new DemoMockError(
      "Luogo pubblico non riconosciuto.",
      400,
      "VALIDATION_ERROR",
    );
  }

  store.seq += 1;
  const eventId = `evt_demo_created_${store.seq}`;
  const created: EventDetailDTO = EventDetailDTOSchema.parse({
    id: eventId,
    title: input.title,
    description: input.description,
    categoryTag: input.categoryTag,
    secondaryTags: input.secondaryTags ?? [],
    venueId: venue.id,
    neighborhood: venue.neighborhood,
    venueName: venue.venueName,
    locationLabel: venue.locationLabel,
    publicLatitude: venue.publicLatitude,
    publicLongitude: venue.publicLongitude,
    startsAt: input.startsAt,
    endsAt: input.endsAt,
    maxParticipants: input.maxParticipants,
    participantCount: 1,
    spotsRemaining: Math.max(0, input.maxParticipants - 1),
    viewerStatus: "organizer",
    accessibilityTags: input.accessibilityTags,
    organizerDisplayName: store.activeUser.displayName,
    visibleParticipants: [
      {
        userId: store.activeUser.userId,
        displayName: store.activeUser.displayName,
      },
    ],
  });

  store.events = [created, ...store.events];

  const validInvitees = (input.inviteConnectionIds ?? [])
    .map((uid) =>
      store.connections.accepted.find((c) => c.otherUserId === uid),
    )
    .filter((c): c is NonNullable<typeof c> => Boolean(c));

  const nowIso = new Date().toISOString();
  for (const conn of validInvitees) {
    store.seq += 1;
    store.invitations.push({
      id: `inv_demo_sent_${store.seq}`,
      eventId: created.id,
      eventTitle: created.title,
      eventCategoryTag: created.categoryTag,
      eventNeighborhood: created.neighborhood,
      eventLocationLabel: created.locationLabel,
      eventStartsAt: created.startsAt,
      eventEndsAt: created.endsAt,
      inviterId: store.activeUser.userId,
      inviterDisplayName: store.activeUser.displayName,
      inviteeId: conn.otherUserId,
      inviteeDisplayName: conn.displayName,
      status: "pending",
      createdAt: nowIso,
      respondedAt: null,
    });
  }

  return CreateEventResponseSchema.parse({
    event: deepClone(created),
    invitationsCreated: validInvitees.length,
  });
}

export function joinMockEvent(eventId: string): EventParticipationResponse {
  const evt = store.events.find((e) => e.id === eventId);
  if (!evt) {
    throw new DemoMockError("Evento non trovato.", 404, "RESOURCE_NOT_FOUND");
  }
  if (evt.viewerStatus === "joined" || evt.viewerStatus === "organizer") {
    return {
      eventId: evt.id,
      status: "joined",
      participantCount: evt.participantCount,
      spotsRemaining: evt.spotsRemaining,
    };
  }
  if (evt.spotsRemaining <= 0) {
    throw new DemoMockError("Questo evento è al completo.", 409, "EVENT_FULL");
  }
  evt.viewerStatus = "joined";
  evt.participantCount += 1;
  evt.spotsRemaining = Math.max(0, evt.maxParticipants - evt.participantCount);
  if (
    !evt.visibleParticipants.some((p) => p.userId === store.activeUser.userId)
  ) {
    evt.visibleParticipants.push({
      userId: store.activeUser.userId,
      displayName: store.activeUser.displayName,
    });
  }
  return {
    eventId: evt.id,
    status: "joined",
    participantCount: evt.participantCount,
    spotsRemaining: evt.spotsRemaining,
  };
}

export function leaveMockEvent(eventId: string): EventParticipationResponse {
  const evt = store.events.find((e) => e.id === eventId);
  if (!evt) {
    throw new DemoMockError("Evento non trovato.", 404, "RESOURCE_NOT_FOUND");
  }
  if (evt.viewerStatus === "joined") {
    evt.viewerStatus = "none";
    evt.participantCount = Math.max(0, evt.participantCount - 1);
    evt.spotsRemaining = Math.min(
      evt.maxParticipants,
      evt.maxParticipants - evt.participantCount,
    );
    evt.visibleParticipants = evt.visibleParticipants.filter(
      (p) => p.userId !== store.activeUser.userId,
    );
  }
  return {
    eventId: evt.id,
    status: "left",
    participantCount: evt.participantCount,
    spotsRemaining: evt.spotsRemaining,
  };
}

export function listMockInvitations(
  direction: InvitationDirection = "received",
): InvitationsListResponse {
  const filtered = store.invitations.filter((inv) =>
    direction === "received"
      ? inv.inviteeId === store.activeUser.userId ||
        (store.activeUser.role === "senior" && inv.inviterId !== store.activeUser.userId)
      : inv.inviterId === store.activeUser.userId,
  );
  return { invitations: deepClone(filtered) };
}

export function respondMockInvitation(
  invitationId: string,
  action: "accept" | "decline",
): RespondInvitationResponse {
  const inv = store.invitations.find((item) => item.id === invitationId);
  if (!inv) {
    throw new DemoMockError("Invito non trovato.", 404, "RESOURCE_NOT_FOUND");
  }
  if (inv.status !== "pending") {
    throw new DemoMockError(
      "Hai già risposto a questo invito.",
      409,
      "ALREADY_JOINED",
    );
  }

  const nextStatus = action === "accept" ? "accepted" : "declined";
  inv.status = nextStatus;
  inv.respondedAt = new Date().toISOString();

  let participantCount: number | undefined;
  let spotsRemaining: number | undefined;

  if (action === "accept") {
    const evt = store.events.find((e) => e.id === inv.eventId);
    if (evt) {
      if (evt.viewerStatus !== "joined" && evt.viewerStatus !== "organizer") {
        if (evt.spotsRemaining <= 0) {
          inv.status = "pending";
          inv.respondedAt = null;
          throw new DemoMockError(
            "Questo evento è al completo.",
            409,
            "EVENT_FULL",
          );
        }
        evt.viewerStatus = "joined";
        evt.participantCount += 1;
        evt.spotsRemaining = Math.max(
          0,
          evt.maxParticipants - evt.participantCount,
        );
        if (
          !evt.visibleParticipants.some(
            (p) => p.userId === store.activeUser.userId,
          )
        ) {
          evt.visibleParticipants.push({
            userId: store.activeUser.userId,
            displayName: store.activeUser.displayName,
          });
        }
      }
      participantCount = evt.participantCount;
      spotsRemaining = evt.spotsRemaining;
    }
  }

  return RespondInvitationResponseSchema.parse({
    invitationId: inv.id,
    eventId: inv.eventId,
    status: nextStatus,
    ...(participantCount !== undefined ? { participantCount } : {}),
    ...(spotsRemaining !== undefined ? { spotsRemaining } : {}),
  });
}

export function listMockConnections(): ConnectionsListResponse {
  return deepClone(store.connections);
}

export function organizeMockPlan(
  payload: OrganizeRequestDTO,
): OrganizationPlanDTO {
  const excluded = new Set(payload.excludeIds ?? []);
  const availableSummaries = store.events
    .map(toEventSummary)
    .filter((e) => !excluded.has(e.id));
  const plan = buildDemoOrganizationPlan(
    payload.objective.objectiveType,
    availableSummaries,
  );
  store.lastPlans = [plan, ...store.lastPlans].slice(0, 6);
  return deepClone(plan);
}

export function confirmMockProposal(
  proposalId: string,
): ConfirmProposalResponse {
  const existing = store.confirmedProposalIds.get(proposalId);
  if (existing) {
    return ConfirmProposalResponseSchema.parse({
      ...deepClone(existing),
      idempotentReplay: true,
    });
  }

  const foundProposal = store.lastPlans
    .flatMap((p) => p.proposals)
    .find((prop) => prop.proposalId === proposalId);

  const confirmedAt = new Date().toISOString();

  if (foundProposal?.proposalType === "neighbor_activity_draft") {
    const draft = foundProposal.activityDraft;
    const created = createMockEvent({
      title: draft.title,
      description: draft.description,
      categoryTag: draft.categoryTag,
      secondaryTags: [],
      venueId: draft.venueId,
      startsAt: draft.startsAt,
      endsAt: draft.endsAt,
      maxParticipants: draft.maxParticipants,
      accessibilityTags: draft.accessibilityTags,
      inviteConnectionIds: draft.suggestedParticipants.map((p) => p.userId),
    });
    const sentInvitations = store.invitations.filter(
      (i) => i.eventId === created.event.id,
    );
    const response = ConfirmProposalResponseSchema.parse({
      proposalId,
      status: "confirmed",
      confirmedAt,
      idempotentReplay: false,
      action: "create_and_invite_event",
      createdEvent: created,
      invitations: sentInvitations.slice(0, 4),
    });
    store.confirmedProposalIds.set(proposalId, response);
    return deepClone(response);
  }

  const targetEventId =
    foundProposal?.proposalType === "existing_event"
      ? foundProposal.event.id
      : proposalId.replace(/^prop_demo_event_/, "");

  const participation = joinMockEvent(targetEventId);
  const response = ConfirmProposalResponseSchema.parse({
    proposalId,
    status: "confirmed",
    confirmedAt,
    idempotentReplay: false,
    action: "join_event",
    participation,
  });
  store.confirmedProposalIds.set(proposalId, response);
  return deepClone(response);
}

export function getMockCaregiverSummary(): CaregiverSummaryResponse {
  return deepClone(store.caregiverSummary);
}

export function getMockCaregiverGrants(): GetCaregiverGrantsResponse {
  return deepClone(store.caregiverGrants);
}

export function updateMockCaregiverGrants(
  payload: UpdateCaregiverGrantsRequest,
): UpdateCaregiverGrantsResponse {
  const base = store.caregiverGrants.relationships[0]!;
  const nextStatus = payload.relationshipStatus ?? "active";
  const grantedScopes =
    nextStatus === "revoked"
      ? []
      : (Object.entries(payload.grants)
          .filter(([, enabled]) => enabled)
          .map(
            ([scope]) => scope,
          ) as UpdateCaregiverGrantsResponse["grantedScopes"]);
  const updated: UpdateCaregiverGrantsResponse = {
    ...deepClone(base),
    caregiverUserId: payload.caregiverUserId,
    relationshipStatus: nextStatus,
    grants: deepClone(payload.grants),
    grantedScopes,
    updatedAt: new Date().toISOString(),
    revokedAt: nextStatus === "revoked" ? new Date().toISOString() : null,
  };
  store.caregiverGrants = {
    relationships: [updated],
  };
  return deepClone(updated);
}
