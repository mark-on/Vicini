import {
  CAREGIVER_NON_CLINICAL_DISCLAIMER_IT,
  type CaregiverSummaryResponse,
  type GetCaregiverGrantsResponse,
  type UpdateCaregiverGrantsRequest,
  type UpdateCaregiverGrantsResponse,
} from "./caregiver";
import type {
  DailyQuestionAnswerRequest,
  DailyQuestionAnswerResponse,
  DailyQuestionTodayResponse,
} from "./daily-question";
import type {
  CreateEventRequest,
  EventDetailDTO,
  EventListResponse,
  EventParticipationResponse,
  EventSummaryDTO,
} from "./events";
import type {
  ConfirmProposalBody,
  ConfirmProposalRequest,
  ConfirmProposalResponse,
  LLMDecisionDTO,
  OrganizationPlanDTO,
  OrganizeRequestDTO,
  PersistableProposalRecord,
  PlannerContextDTO,
  ServerHydrationTarget,
  ServerPlanningEnvelope,
} from "./planner";
import type {
  GetProfileResponse,
  InterestOverrideRequest,
  UpdateProfileRequest,
} from "./profile";
import type { GetSessionResponse, SwitchSessionRequest } from "./session";
import type {
  ConnectionsListResponse,
  DiscoverablePeopleResponse,
  EventInvitationDTO,
  InvitationsListResponse,
  RespondInvitationRequest,
  RespondInvitationResponse,
} from "./social";
import { PUBLIC_NEIGHBORHOOD_MAP_CENTERS, PUBLIC_VENUE_PRESETS } from "./taxonomy";

/**
 * Shared synthetic examples conforming to all Vicini contracts.
 * Clearly labeled as synthetic demo/test fixtures (Maria Rossi, Giuseppe Bianchi,
 * Anna Conti, Carlo Ferri, Lucia Moretti). Validated by tests/contracts/.
 */

export const SYNTHETIC_SESSION_RESPONSE: GetSessionResponse = {
  activeUser: {
    userId: "usr_maria",
    displayName: "Maria Rossi",
    role: "senior",
    timezone: "Europe/Rome",
    neighborhood: "porta_venezia",
  },
  demoMode: true,
  demoPersonas: [
    {
      userId: "usr_maria",
      displayName: "Maria Rossi",
      role: "senior",
      ageRange: "70-79",
      neighborhood: "porta_venezia",
      shortRoleNoteIt: "Persona principale: connessa con Giuseppe e Anna",
    },
    {
      userId: "usr_giuseppe",
      displayName: "Giuseppe Bianchi",
      role: "senior",
      ageRange: "70-79",
      neighborhood: "porta_venezia",
      shortRoleNoteIt: "Vicino connesso con consenso a interessi e orari di gruppo",
    },
    {
      userId: "usr_anna",
      displayName: "Anna Conti",
      role: "senior",
      ageRange: "60-69",
      neighborhood: "citta_studi",
      shortRoleNoteIt: "Vicina connessa: interessi condivisi, orari non condivisi",
    },
    {
      userId: "usr_carlo",
      displayName: "Carlo Ferri",
      role: "senior",
      ageRange: "70-79",
      neighborhood: "brera",
      shortRoleNoteIt: "Scopribile nel quartiere, non ancora connesso con Maria",
    },
    {
      userId: "usr_lucia",
      displayName: "Lucia Moretti",
      role: "senior",
      ageRange: "80+",
      neighborhood: "porta_romana",
      shortRoleNoteIt: "Preferisce ritmo calmo e luoghi senza barriere",
    },
  ],
};

export const SYNTHETIC_SWITCH_SESSION_REQUEST: SwitchSessionRequest = {
  userId: "usr_giuseppe",
};

export const SYNTHETIC_PROFILE_RESPONSE: GetProfileResponse = {
  profile: {
    userId: "usr_maria",
    displayName: "Maria Rossi",
    ageRange: "70-79",
    neighborhood: "porta_venezia",
    bioIt: "Amo leggere, fare passeggiate tranquille ai giardini e bere un caffè in compagnia.",
    noveltyPreference: "balanced",
    socialActivityPace: "moderate",
    requiresStepFreeAccess: false,
    discoverable: true,
    showInEventLists: true,
    allowGroupPlanningInterests: true,
    allowGroupPlanningAvailability: true,
    updatedAt: "2026-12-02T08:00:00Z",
  },
  explicitInterests: ["lettura", "passeggiate", "caffe_chiacchiere"],
  inferredInterests: [
    {
      tag: "laboratorio_creativo",
      inferredWeight: 0.4,
      boostedByDailyQuestion: true,
      lastAnsweredAt: "2026-12-02T09:15:00Z",
    },
  ],
  suppressedTags: [],
  effectiveWeights: [
    {
      tag: "lettura",
      weight: 0.7,
      explicit: true,
      boostedByDailyQuestion: false,
      suppressed: false,
    },
    {
      tag: "passeggiate",
      weight: 0.7,
      explicit: true,
      boostedByDailyQuestion: false,
      suppressed: false,
    },
    {
      tag: "caffe_chiacchiere",
      weight: 0.7,
      explicit: true,
      boostedByDailyQuestion: false,
      suppressed: false,
    },
    {
      tag: "laboratorio_creativo",
      weight: 0.4,
      explicit: false,
      boostedByDailyQuestion: true,
      suppressed: false,
    },
  ],
  availabilities: [
    { dayGroup: "weekday", timeSlot: "morning" },
    { dayGroup: "weekend", timeSlot: "afternoon" },
  ],
};

export const SYNTHETIC_UPDATE_PROFILE_REQUEST: UpdateProfileRequest = {
  noveltyPreference: "balanced",
  allowGroupPlanningAvailability: true,
  explicitInterests: ["lettura", "passeggiate", "caffe_chiacchiere"],
  availabilities: [
    { dayGroup: "weekday", timeSlot: "morning" },
    { dayGroup: "weekend", timeSlot: "afternoon" },
  ],
};

export const SYNTHETIC_INTEREST_OVERRIDE_REQUEST: InterestOverrideRequest = {
  tag: "laboratorio_creativo",
  action: "promote",
};

export const SYNTHETIC_DAILY_QUESTION_TODAY: DailyQuestionTodayResponse = {
  scheduledDate: "2026-12-02",
  timezone: "Europe/Rome",
  status: "pending",
  question: {
    id: "dq_10",
    category: "creativita_scoperta",
    promptIt: "Quale nuova attività ti incuriosirebbe provare questa settimana?",
    presentationType: "image_cards",
    options: [
      {
        optionId: "dq_10_ceramica",
        labelIt: "Laboratorio di ceramica",
        imageAssetPath: "/images/daily-question/ceramica.svg",
        altTextIt: "Illustrazione di mani che modellano un vaso in ceramica",
        interestMappings: [{ tag: "laboratorio_creativo", delta: 0.4 }],
      },
      {
        optionId: "dq_10_cucina",
        labelIt: "Cucina in compagnia",
        imageAssetPath: "/images/daily-question/cucina.svg",
        altTextIt: "Illustrazione di ingredienti freschi su un tavolo condiviso",
        interestMappings: [{ tag: "cucina_conviviale", delta: 0.4 }],
      },
      {
        optionId: "dq_10_foto",
        labelIt: "Passeggiata fotografica",
        imageAssetPath: "/images/daily-question/fotografia.svg",
        altTextIt: "Illustrazione di una macchina fotografica in un parco cittadino",
        interestMappings: [
          { tag: "fotografia", delta: 0.35 },
          { tag: "passeggiate", delta: 0.15 },
        ],
      },
      {
        optionId: "dq_10_lettura",
        labelIt: "Gruppo di lettura",
        imageAssetPath: "/images/daily-question/lettura.svg",
        altTextIt: "Illustrazione di un libro aperto vicino a una tazza di tè",
        interestMappings: [{ tag: "lettura", delta: 0.4 }],
      },
    ],
  },
  selectedOptionId: null,
  canReviseToday: true,
};

export const SYNTHETIC_DAILY_QUESTION_ANSWER_REQUEST: DailyQuestionAnswerRequest =
  {
    questionId: "dq_10",
    scheduledDate: "2026-12-02",
    status: "answered",
    selectedOptionId: "dq_10_ceramica",
    allowRevision: false,
  };

export const SYNTHETIC_DAILY_QUESTION_ANSWER_RESPONSE: DailyQuestionAnswerResponse =
  {
    recorded: true,
    idempotentReplay: false,
    revisionApplied: false,
    status: "answered",
    affectedInterests: ["laboratorio_creativo"],
  };

const montanelliVenue = PUBLIC_VENUE_PRESETS[0]!;
const melzoVenue = PUBLIC_VENUE_PRESETS[1]!;
const bibliotecaVenue = PUBLIC_VENUE_PRESETS[2]!;
const valvassoriVenue = PUBLIC_VENUE_PRESETS[4]!;

export const SYNTHETIC_EVENT_SUMMARY_WALK: EventSummaryDTO = {
  id: "evt_passeggiata_01",
  title: "Passeggiata calma ai Giardini Montanelli",
  categoryTag: "passeggiate",
  secondaryTags: ["caffe_chiacchiere"],
  venueId: montanelliVenue.id,
  neighborhood: montanelliVenue.neighborhood,
  venueName: montanelliVenue.venueName,
  locationLabel: montanelliVenue.locationLabel,
  publicLatitude: montanelliVenue.publicLatitude,
  publicLongitude: montanelliVenue.publicLongitude,
  startsAt: "2026-12-05T09:00:00Z",
  endsAt: "2026-12-05T10:30:00Z",
  maxParticipants: 8,
  participantCount: 4,
  spotsRemaining: 4,
  viewerStatus: "none",
  accessibilityTags: ["senza_barriere", "ritmo_calmo", "vicino_mezzi"],
};

export const SYNTHETIC_EVENT_SUMMARY_CERAMICS: EventSummaryDTO = {
  id: "evt_ceramica_01",
  title: "Laboratorio di ceramica per principianti",
  categoryTag: "laboratorio_creativo",
  secondaryTags: ["caffe_chiacchiere"],
  venueId: valvassoriVenue.id,
  neighborhood: valvassoriVenue.neighborhood,
  venueName: valvassoriVenue.venueName,
  locationLabel: valvassoriVenue.locationLabel,
  publicLatitude: valvassoriVenue.publicLatitude,
  publicLongitude: valvassoriVenue.publicLongitude,
  startsAt: "2026-12-06T14:00:00Z",
  endsAt: "2026-12-06T16:00:00Z",
  maxParticipants: 6,
  participantCount: 3,
  spotsRemaining: 3,
  viewerStatus: "none",
  accessibilityTags: ["posti_a_sedere", "piccolo_gruppo", "ritmo_calmo"],
};

export const SYNTHETIC_EVENT_DETAIL: EventDetailDTO = {
  ...SYNTHETIC_EVENT_SUMMARY_CERAMICS,
  description:
    "Un pomeriggio rilassato per modellare piccoli oggetti in argilla senza bisogno di esperienza. Materiali inclusi e pausa tè a metà incontro.",
  organizerDisplayName: "Carlo Ferri",
  visibleParticipants: [
    { userId: "usr_carlo", displayName: "Carlo Ferri" },
    { userId: "usr_anna", displayName: "Anna Conti" },
  ],
};

export const SYNTHETIC_EVENT_LIST_RESPONSE: EventListResponse = {
  events: [SYNTHETIC_EVENT_SUMMARY_WALK, SYNTHETIC_EVENT_SUMMARY_CERAMICS],
  total: 2,
  mapDefaults: PUBLIC_NEIGHBORHOOD_MAP_CENTERS.porta_venezia,
};

export const SYNTHETIC_CREATE_EVENT_REQUEST: CreateEventRequest = {
  title: "Caffè e lettura nel parco",
  description:
    "Ci troviamo al mattino per leggere qualche pagina insieme e scambiare due chiacchiere con calma.",
  categoryTag: "lettura",
  secondaryTags: ["caffe_chiacchiere"],
  venueId: bibliotecaVenue.id,
  startsAt: "2026-12-08T09:30:00Z",
  endsAt: "2026-12-08T11:00:00Z",
  maxParticipants: 6,
  accessibilityTags: ["senza_barriere", "posti_a_sedere", "ambiente_silenzioso"],
  inviteConnectionIds: ["usr_giuseppe", "usr_anna"],
};

export const SYNTHETIC_PARTICIPATION_RESPONSE: EventParticipationResponse = {
  eventId: "evt_ceramica_01",
  status: "joined",
  participantCount: 4,
  spotsRemaining: 2,
};

export const SYNTHETIC_CONNECTIONS_RESPONSE: ConnectionsListResponse = {
  accepted: [
    {
      relationshipId: "rel_maria_giuseppe",
      otherUserId: "usr_giuseppe",
      displayName: "Giuseppe Bianchi",
      ageRange: "70-79",
      neighborhood: "porta_venezia",
      sharedInterests: ["passeggiate", "caffe_chiacchiere"],
      status: "accepted",
      createdAt: "2026-11-10T10:00:00Z",
    },
    {
      relationshipId: "rel_maria_anna",
      otherUserId: "usr_anna",
      displayName: "Anna Conti",
      ageRange: "60-69",
      neighborhood: "citta_studi",
      sharedInterests: ["lettura"],
      status: "accepted",
      createdAt: "2026-11-12T15:00:00Z",
    },
  ],
  pendingSent: [],
  pendingReceived: [],
};

export const SYNTHETIC_INVITATION: EventInvitationDTO = {
  id: "inv_01",
  eventId: "evt_passeggiata_01",
  eventTitle: "Passeggiata calma ai Giardini Montanelli",
  eventCategoryTag: "passeggiate",
  eventNeighborhood: "porta_venezia",
  eventLocationLabel: "Giardini Indro Montanelli — Ingresso Porta Venezia",
  eventStartsAt: "2026-12-05T09:00:00Z",
  eventEndsAt: "2026-12-05T10:30:00Z",
  inviterId: "usr_maria",
  inviterDisplayName: "Maria Rossi",
  inviteeId: "usr_giuseppe",
  inviteeDisplayName: "Giuseppe Bianchi",
  status: "pending",
  createdAt: "2026-12-02T10:00:00Z",
  respondedAt: null,
};

export const SYNTHETIC_INVITATIONS_RESPONSE: InvitationsListResponse = {
  invitations: [SYNTHETIC_INVITATION],
};

export const SYNTHETIC_RESPOND_INVITATION_REQUEST: RespondInvitationRequest = {
  action: "accept",
};

export const SYNTHETIC_RESPOND_INVITATION_RESPONSE: RespondInvitationResponse =
  {
    invitationId: "inv_01",
    eventId: "evt_passeggiata_01",
    status: "accepted",
    participantCount: 5,
    spotsRemaining: 3,
  };

export const SYNTHETIC_ORGANIZE_REQUEST: OrganizeRequestDTO = {
  objective: {
    objectiveType: "discover_activities",
    preferredDayGroup: "any",
    strictTimeConstraint: false,
    maxSelections: 2,
  },
  excludeIds: [],
};

/**
 * Outbound PlannerContextDTO: strictly pseudonymized, zero PII, zero GPS coords.
 */
export const SYNTHETIC_PLANNER_CONTEXT: PlannerContextDTO = {
  contextId: "ctx_demo_20261202_001",
  objective: {
    objectiveType: "discover_activities",
    preferredDayGroup: "any",
    strictTimeConstraint: false,
    maxSelections: 2,
  },
  principles: {
    respectUserAutonomy: true,
    respectLowActivityPace: "moderate",
    allowOverrideTopNumericalRank: true,
    avoidSocialPressure: true,
    mustCiteOnlyProvidedEvidenceIds: true,
    noUnverifiedConfidenceClaims: true,
  },
  userProfileSummary: {
    noveltyPreference: "balanced",
    socialActivityPace: "moderate",
    dataSufficiency: "sufficient",
    recentDeclineCount: 0,
    topInterests: [
      { tag: "lettura", weight: 0.7, boostedByDailyQuestion: false },
      { tag: "passeggiate", weight: 0.7, boostedByDailyQuestion: false },
      {
        tag: "laboratorio_creativo",
        weight: 0.4,
        boostedByDailyQuestion: true,
      },
    ],
    recentActivityCategories: [{ tag: "passeggiate", count: 3 }],
  },
  feasibleOptions: [
    {
      optionToken: "opt_1",
      optionType: "existing_event",
      categoryTag: "passeggiate",
      noveltyBucket: "familiar",
      engineScore: 0.86,
      engineRank: 1,
      timeWindowCode: "weekend_morning",
      zoneProximity: "same_zone",
      optionSignals: {
        spotsRemaining: 4,
        maxParticipants: 8,
        totalJoinedCount: 4,
        newPeopleCount: 3,
        familiarConnectionsCount: 1,
        accessibilityTags: ["senza_barriere", "ritmo_calmo", "vicino_mezzi"],
        hasDailyQuestionMatch: false,
      },
      evidence: [
        {
          evidenceId: "ev_01",
          factCode: "EXPLICIT_INTEREST_MATCH",
          factDetail: { interestTag: "passeggiate" },
        },
        {
          evidenceId: "ev_02",
          factCode: "SAME_OR_ADJACENT_NEIGHBORHOOD",
          factDetail: { zoneProximity: "same_zone" },
        },
        {
          evidenceId: "ev_03",
          factCode: "LOW_PRESSURE_SMALL_GROUP",
          factDetail: { maxParticipants: 8 },
        },
      ],
    },
    {
      optionToken: "opt_2",
      optionType: "existing_event",
      categoryTag: "laboratorio_creativo",
      noveltyBucket: "stretch",
      engineScore: 0.79,
      engineRank: 2,
      timeWindowCode: "weekend_afternoon",
      zoneProximity: "adjacent_zone",
      optionSignals: {
        spotsRemaining: 3,
        maxParticipants: 6,
        totalJoinedCount: 3,
        newPeopleCount: 2,
        familiarConnectionsCount: 1,
        accessibilityTags: ["posti_a_sedere", "piccolo_gruppo", "ritmo_calmo"],
        hasDailyQuestionMatch: true,
      },
      evidence: [
        {
          evidenceId: "ev_04",
          factCode: "DAILY_QUESTION_ALIGNMENT",
          factDetail: { interestTag: "laboratorio_creativo", daysAgo: 0 },
        },
        {
          evidenceId: "ev_05",
          factCode: "AVAILABILITY_OVERLAP",
          factDetail: { timeWindowCode: "weekend_afternoon" },
        },
        {
          evidenceId: "ev_06",
          factCode: "LOW_PRESSURE_SMALL_GROUP",
          factDetail: { maxParticipants: 6 },
        },
      ],
    },
  ],
};

/**
 * Demonstrates genuine LLM organizational decision-making:
 * prioritizes rank #2 (`opt_2`) because it aligns with today's Daily Question,
 * balanced alongside rank #1 (`opt_1`) for familiarity.
 */
export const SYNTHETIC_LLM_DECISION: LLMDecisionDTO = {
  overallBalanceGoal: "GENTLE_NOVELTY",
  selections: [
    {
      optionToken: "opt_2",
      citedEvidenceIds: ["ev_04", "ev_05"],
      balanceGoal: "GENTLE_NOVELTY",
      overrideTopRankReason: "DAILY_QUESTION_PRIORITY",
    },
    {
      optionToken: "opt_1",
      citedEvidenceIds: ["ev_01", "ev_02"],
      balanceGoal: "COMFORT_AND_FAMILIARITY",
      overrideTopRankReason: "NONE_TOP_RANK",
    },
  ],
};

export const SYNTHETIC_SERVER_PLANNING_ENVELOPE: ServerPlanningEnvelope = {
  envelopeId: "ctx_demo_20261202_001",
  sessionUserId: "usr_maria",
  createdAt: "2026-12-02T10:00:00Z",
  expiresAt: "2026-12-02T10:15:00Z",
  stateFingerprint: "fp_demo_20261202_01",
  plannerContext: SYNTHETIC_PLANNER_CONTEXT,
  pseudonymMap: {
    opt_1: {
      targetType: "existing_event",
      eventId: SYNTHETIC_EVENT_SUMMARY_WALK.id,
      event: SYNTHETIC_EVENT_SUMMARY_WALK,
    },
    opt_2: {
      targetType: "existing_event",
      eventId: SYNTHETIC_EVENT_SUMMARY_CERAMICS.id,
      event: SYNTHETIC_EVENT_SUMMARY_CERAMICS,
    },
  },
};

export const SYNTHETIC_ORGANIZATION_PLAN_READY: OrganizationPlanDTO = {
  status: "proposals_ready",
  objectiveType: "discover_activities",
  decisionSource: "llm_organizer",
  adaptedFromDailyQuestion: true,
  dataSufficiency: "sufficient",
  generatedAt: "2026-12-02T10:00:00Z",
  proposalExpiresAt: "2026-12-02T10:15:00Z",
  stateFingerprint: "fp_demo_20261202_01",
  overallStrategyIt:
    "Abbiamo unito una piccola novità in linea con la tua risposta di oggi a un'attività familiare nel tuo quartiere.",
  proposals: [
    {
      proposalId: "prop_demo_01",
      proposalType: "existing_event",
      engineRank: 2,
      noveltyBucket: "stretch",
      balanceGoal: "GENTLE_NOVELTY",
      overrideTopRankReason: "DAILY_QUESTION_PRIORITY",
      citedEvidenceIds: ["ev_04", "ev_05"],
      reasonsIt: [
        "In linea con la tua risposta di oggi: Laboratori creativi",
        "Compatibile con la tua fascia preferita (Pomeriggio, fine settimana)",
      ],
      requiresConfirmationAction: "join_event",
      event: SYNTHETIC_EVENT_SUMMARY_CERAMICS,
    },
    {
      proposalId: "prop_demo_02",
      proposalType: "existing_event",
      engineRank: 1,
      noveltyBucket: "familiar",
      balanceGoal: "COMFORT_AND_FAMILIARITY",
      overrideTopRankReason: "NONE_TOP_RANK",
      citedEvidenceIds: ["ev_01", "ev_02"],
      reasonsIt: [
        "Corrisponde al tuo interesse per Passeggiate",
        "Nel tuo quartiere",
      ],
      requiresConfirmationAction: "join_event",
      event: SYNTHETIC_EVENT_SUMMARY_WALK,
    },
  ],
};

export const SYNTHETIC_ORGANIZATION_PLAN_NEIGHBORS: OrganizationPlanDTO = {
  status: "proposals_ready",
  objectiveType: "organize_neighbors_activity",
  decisionSource: "deterministic_fallback",
  fallbackReasonCode: "PROVIDER_UNCONFIGURED",
  adaptedFromDailyQuestion: false,
  dataSufficiency: "sufficient",
  generatedAt: "2026-12-02T10:05:00Z",
  proposalExpiresAt: "2026-12-02T10:20:00Z",
  stateFingerprint: "fp_demo_neighbors_01",
  overallStrategyIt:
    "Ecco una proposta semplice e senza impegno da preparare con i tuoi vicini. Nessun invito viene inviato prima della tua conferma.",
  proposals: [
    {
      proposalId: "prop_neighbor_01",
      proposalType: "neighbor_activity_draft",
      engineRank: 1,
      noveltyBucket: "familiar",
      balanceGoal: "GROUP_HARMONY",
      overrideTopRankReason: "NONE_TOP_RANK",
      citedEvidenceIds: ["ev_07", "ev_08"],
      reasonsIt: [
        "Orario compatibile con 2 su 3 persone (1 da confermare)",
        "Buona affinità con gli interessi condivisi del gruppo (Caffè e chiacchiere)",
      ],
      requiresConfirmationAction: "create_and_invite_event",
      activityDraft: {
        title: "Caffè e chiacchiere in Porta Venezia",
        description:
          "Un incontro tranquillo tra vicini in un luogo pubblico accessibile, con conferma libera per ciascun invitato.",
        categoryTag: "caffe_chiacchiere",
        venueId: melzoVenue.id,
        neighborhood: melzoVenue.neighborhood,
        venueName: melzoVenue.venueName,
        locationLabel: melzoVenue.locationLabel,
        publicLatitude: melzoVenue.publicLatitude,
        publicLongitude: melzoVenue.publicLongitude,
        startsAt: "2026-12-07T09:30:00Z",
        endsAt: "2026-12-07T11:00:00Z",
        maxParticipants: 4,
        accessibilityTags: [
          "senza_barriere",
          "posti_a_sedere",
          "piccolo_gruppo",
        ],
        suggestedParticipants: [
          {
            userId: "usr_giuseppe",
            displayName: "Giuseppe Bianchi",
            neighborhood: "porta_venezia",
            availabilityStatus: "compatible",
          },
          {
            userId: "usr_anna",
            displayName: "Anna Conti",
            neighborhood: "citta_studi",
            availabilityStatus: "unknown",
          },
        ],
        availabilitySummaryIt:
          "Orario compatibile con Maria e Giuseppe; la disponibilità di Anna non è condivisa e verrà confermata con il suo invito.",
      },
    },
  ],
};

export const SYNTHETIC_ORGANIZATION_PLAN_EMPTY: OrganizationPlanDTO = {
  status: "no_feasible_options",
  objectiveType: "discover_activities",
  decisionSource: "not_applicable_empty",
  emptyReasonCode: "NO_UPCOMING_EVENTS",
  adaptedFromDailyQuestion: false,
  dataSufficiency: "limited",
  generatedAt: "2026-12-02T10:10:00Z",
  proposalExpiresAt: "2026-12-02T10:25:00Z",
  stateFingerprint: "fp_demo_empty_01",
  overallStrategyIt:
    "Al momento non ci sono eventi compatibili con questi filtri. Puoi allargare il quartiere oppure creare un nuovo incontro nella sezione Eventi.",
  proposals: [],
};

const syntheticNeighborProposal = SYNTHETIC_ORGANIZATION_PLAN_NEIGHBORS.proposals[0]!;
if (syntheticNeighborProposal.proposalType !== "neighbor_activity_draft") {
  throw new Error("Expected synthetic neighbor activity draft proposal");
}

export const SYNTHETIC_NEIGHBOR_HYDRATION_TARGET: ServerHydrationTarget = {
  targetType: "neighbor_activity_draft",
  draftId: "draft_neighbor_01",
  timeWindowCode: "weekday_morning",
  participantRevalidationSnapshots: [
    {
      userId: "usr_giuseppe",
      expectedAvailabilityStatus: "compatible",
      reliedOnInterestConsent: true,
      reliedOnAvailabilityConsent: true,
    },
    {
      userId: "usr_anna",
      expectedAvailabilityStatus: "unknown",
      reliedOnInterestConsent: true,
      reliedOnAvailabilityConsent: false,
    },
  ],
  activityDraft: syntheticNeighborProposal.activityDraft,
};

export const SYNTHETIC_CONFIRM_PROPOSAL_BODY: ConfirmProposalBody = {
  stateFingerprint: "fp_demo_20261202_01",
};

export const SYNTHETIC_CONFIRM_PROPOSAL_REQUEST: ConfirmProposalRequest = {
  proposalId: "prop_demo_01",
  stateFingerprint: "fp_demo_20261202_01",
};

export const SYNTHETIC_CONFIRM_PROPOSAL_RESPONSE_JOIN: ConfirmProposalResponse =
  {
    proposalId: "prop_demo_01",
    action: "join_event",
    status: "confirmed",
    confirmedAt: "2026-12-02T10:03:00Z",
    idempotentReplay: false,
    participation: SYNTHETIC_PARTICIPATION_RESPONSE,
  };

export const SYNTHETIC_CONFIRM_PROPOSAL_RESPONSE_CONNECTION: ConfirmProposalResponse =
  {
    proposalId: "prop_person_01",
    action: "request_connection",
    status: "confirmed",
    confirmedAt: "2026-12-02T10:04:00Z",
    idempotentReplay: false,
    connectionRequest: {
      relationshipId: "rel_maria_carlo",
      targetUserId: "usr_carlo",
      status: "pending",
    },
  };

export const SYNTHETIC_CONFIRM_PROPOSAL_RESPONSE_CREATE_INVITE: ConfirmProposalResponse =
  {
    proposalId: "prop_neighbor_01",
    action: "create_and_invite_event",
    status: "confirmed",
    confirmedAt: "2026-12-02T10:07:00Z",
    idempotentReplay: false,
    createdEvent: {
      event: {
        id: "evt_caffe_vicini_01",
        title: "Caffè e chiacchiere in Porta Venezia",
        description:
          "Un incontro tranquillo tra vicini in un luogo pubblico accessibile, con conferma libera per ciascun invitato.",
        categoryTag: "caffe_chiacchiere",
        secondaryTags: [],
        venueId: melzoVenue.id,
        neighborhood: melzoVenue.neighborhood,
        venueName: melzoVenue.venueName,
        locationLabel: melzoVenue.locationLabel,
        publicLatitude: melzoVenue.publicLatitude,
        publicLongitude: melzoVenue.publicLongitude,
        startsAt: "2026-12-07T09:30:00Z",
        endsAt: "2026-12-07T11:00:00Z",
        maxParticipants: 4,
        participantCount: 1,
        spotsRemaining: 3,
        viewerStatus: "organizer",
        accessibilityTags: [
          "senza_barriere",
          "posti_a_sedere",
          "piccolo_gruppo",
        ],
        organizerDisplayName: "Maria Rossi",
        visibleParticipants: [{ userId: "usr_maria", displayName: "Maria Rossi" }],
      },
      invitationsCreated: 2,
    },
    invitations: [
      {
        id: "inv_neighbor_01",
        eventId: "evt_caffe_vicini_01",
        eventTitle: "Caffè e chiacchiere in Porta Venezia",
        eventCategoryTag: "caffe_chiacchiere",
        eventNeighborhood: melzoVenue.neighborhood,
        eventLocationLabel: melzoVenue.locationLabel,
        eventStartsAt: "2026-12-07T09:30:00Z",
        eventEndsAt: "2026-12-07T11:00:00Z",
        inviterId: "usr_maria",
        inviterDisplayName: "Maria Rossi",
        inviteeId: "usr_giuseppe",
        inviteeDisplayName: "Giuseppe Bianchi",
        status: "pending",
        createdAt: "2026-12-02T10:07:00Z",
        respondedAt: null,
      },
      {
        id: "inv_neighbor_02",
        eventId: "evt_caffe_vicini_01",
        eventTitle: "Caffè e chiacchiere in Porta Venezia",
        eventCategoryTag: "caffe_chiacchiere",
        eventNeighborhood: melzoVenue.neighborhood,
        eventLocationLabel: melzoVenue.locationLabel,
        eventStartsAt: "2026-12-07T09:30:00Z",
        eventEndsAt: "2026-12-07T11:00:00Z",
        inviterId: "usr_maria",
        inviterDisplayName: "Maria Rossi",
        inviteeId: "usr_anna",
        inviteeDisplayName: "Anna Conti",
        status: "pending",
        createdAt: "2026-12-02T10:07:00Z",
        respondedAt: null,
      },
    ],
  };

export const SYNTHETIC_PERSISTABLE_PROPOSAL_JOIN: PersistableProposalRecord = {
  proposalId: "prop_demo_01",
  envelopeId: "ctx_demo_20261202_001",
  ownerUserId: "usr_maria",
  objectiveType: "discover_activities",
  proposalType: "existing_event",
  requiresConfirmationAction: "join_event",
  stateFingerprint: "fp_demo_20261202_01",
  createdAt: "2026-12-02T10:00:00Z",
  expiresAt: "2026-12-02T10:15:00Z",
  authoritativeTarget: {
    action: "join_event",
    eventId: SYNTHETIC_EVENT_SUMMARY_CERAMICS.id,
  },
};

export const SYNTHETIC_PERSISTABLE_PROPOSAL_NEIGHBOR_DRAFT: PersistableProposalRecord =
  {
    proposalId: "prop_neighbor_01",
    envelopeId: "ctx_demo_neighbors_001",
    ownerUserId: "usr_maria",
    objectiveType: "organize_neighbors_activity",
    proposalType: "neighbor_activity_draft",
    requiresConfirmationAction: "create_and_invite_event",
    stateFingerprint: "fp_demo_neighbors_01",
    createdAt: "2026-12-02T10:05:00Z",
    expiresAt: "2026-12-02T10:20:00Z",
    authoritativeTarget: {
      action: "create_and_invite_event",
      venueId: melzoVenue.id,
      title: "Caffè e chiacchiere in Porta Venezia",
      description:
        "Un incontro tranquillo tra vicini in un luogo pubblico accessibile, con conferma libera per ciascun invitato.",
      categoryTag: "caffe_chiacchiere",
      startsAt: "2026-12-07T09:30:00Z",
      endsAt: "2026-12-07T11:00:00Z",
      timeWindowCode: "weekday_morning",
      maxParticipants: 4,
      accessibilityTags: [
        "senza_barriere",
        "posti_a_sedere",
        "piccolo_gruppo",
      ],
      participantSnapshots: [
        {
          userId: "usr_giuseppe",
          expectedAvailabilityStatus: "compatible",
          reliedOnInterestConsent: true,
          reliedOnAvailabilityConsent: true,
        },
        {
          userId: "usr_anna",
          expectedAvailabilityStatus: "unknown",
          reliedOnInterestConsent: true,
          reliedOnAvailabilityConsent: false,
        },
      ],
    },
  };

export const SYNTHETIC_DISCOVERABLE_PEOPLE_RESPONSE: DiscoverablePeopleResponse =
  {
    people: [
      {
        userId: "usr_carlo",
        displayName: "Carlo Ferri",
        ageRange: "70-79",
        neighborhood: "brera",
        bioIt:
          "Appassionato di ceramica, musei e passeggiate tranquille nel quartiere.",
        sharedInterests: ["laboratorio_creativo", "passeggiate"],
        mutualConnectionsCount: 1,
        sharedPastEventsCount: 1,
      },
    ],
  };

export const SYNTHETIC_UPDATE_CAREGIVER_GRANTS_REQUEST: UpdateCaregiverGrantsRequest =
  {
    caregiverUserId: "usr_elena",
    relationshipStatus: "active",
    grants: {
      senior_summary: true,
      connections_count: true,
      upcoming_activities: true,
      activity_history: true,
      interests: true,
      synthetic_steps: true,
      recorded_activity_index: true,
      synthetic_location: false,
    },
  };

export const SYNTHETIC_UPDATE_CAREGIVER_GRANTS_RESPONSE: UpdateCaregiverGrantsResponse =
  {
    relationshipId: "cg_rel_maria_elena",
    seniorId: "usr_maria",
    caregiverUserId: "usr_elena",
    caregiverDisplayName: "Elena Rossi",
    relationshipLabelIt: "Figlia",
    relationshipStatus: "active",
    grants: SYNTHETIC_UPDATE_CAREGIVER_GRANTS_REQUEST.grants,
    grantedScopes: [
      "senior_summary",
      "connections_count",
      "upcoming_activities",
      "activity_history",
      "interests",
      "synthetic_steps",
      "recorded_activity_index",
    ],
    updatedAt: "2026-12-02T10:30:00Z",
    revokedAt: null,
  };

export const SYNTHETIC_GET_CAREGIVER_GRANTS_RESPONSE: GetCaregiverGrantsResponse =
  {
    relationships: [SYNTHETIC_UPDATE_CAREGIVER_GRANTS_RESPONSE],
  };

export const SYNTHETIC_CAREGIVER_SUMMARY_RESPONSE: CaregiverSummaryResponse = {
  relationshipId: "cg_rel_maria_elena",
  seniorId: "usr_maria",
  caregiverId: "usr_elena",
  relationshipLabelIt: "Figlia",
  relationshipStatus: "active",
  timezone: "Europe/Rome",
  generatedAt: "2026-12-02T10:35:00Z",
  nonClinicalDisclaimerIt: CAREGIVER_NON_CLINICAL_DISCLAIMER_IT,
  grantedScopes: [
    "senior_summary",
    "connections_count",
    "upcoming_activities",
    "activity_history",
    "interests",
    "synthetic_steps",
    "recorded_activity_index",
  ],
  sections: {
    senior_summary: {
      status: "available",
      data: {
        seniorId: "usr_maria",
        displayName: "Maria Rossi",
        ageRange: "70-79",
        neighborhood: "porta_venezia",
        timezone: "Europe/Rome",
        socialActivityPace: "moderate",
        noveltyPreference: "balanced",
        requiresStepFreeAccess: false,
        bioIt:
          "Amo leggere, fare passeggiate tranquille ai giardini e bere un caffè in compagnia.",
        updatedAt: "2026-12-02T08:00:00Z",
      },
    },
    connections_count: {
      status: "available",
      data: {
        acceptedConnectionsCount: 2,
        computedAt: "2026-12-02T10:35:00Z",
      },
    },
    upcoming_activities: {
      status: "available",
      data: {
        totalCount: 1,
        items: [
          {
            eventId: SYNTHETIC_EVENT_SUMMARY_WALK.id,
            title: SYNTHETIC_EVENT_SUMMARY_WALK.title,
            categoryTag: SYNTHETIC_EVENT_SUMMARY_WALK.categoryTag,
            venueId: SYNTHETIC_EVENT_SUMMARY_WALK.venueId,
            neighborhood: SYNTHETIC_EVENT_SUMMARY_WALK.neighborhood,
            venueName: SYNTHETIC_EVENT_SUMMARY_WALK.venueName,
            locationLabel: SYNTHETIC_EVENT_SUMMARY_WALK.locationLabel,
            startsAt: SYNTHETIC_EVENT_SUMMARY_WALK.startsAt,
            endsAt: SYNTHETIC_EVENT_SUMMARY_WALK.endsAt,
            accessibilityTags: SYNTHETIC_EVENT_SUMMARY_WALK.accessibilityTags,
            participationStatus: "joined",
          },
        ],
      },
    },
    activity_history: {
      status: "available",
      data: {
        timezone: "Europe/Rome",
        windowDays: 28,
        windowStartDate: "2026-11-05",
        windowEndDate: "2026-12-02",
        totalCount: 1,
        items: [
          {
            eventId: "evt_past_reading_01",
            title: "Gruppo di lettura in biblioteca",
            categoryTag: "lettura",
            venueId: "venue_pv_biblioteca",
            neighborhood: "porta_venezia",
            venueName: "Biblioteca Venezia",
            locationLabel: "Biblioteca Venezia — Sala Lettura",
            startsAt: "2026-11-26T09:30:00Z",
            endsAt: "2026-11-26T11:00:00Z",
            accessibilityTags: ["senza_barriere", "posti_a_sedere"],
            participationStatus: "attended",
          },
        ],
      },
    },
    interests: {
      status: "available",
      data: {
        explicitInterests: ["lettura", "passeggiate", "caffe_chiacchiere"],
        noveltyPreference: "balanced",
        socialActivityPace: "moderate",
        updatedAt: "2026-12-02T08:00:00Z",
      },
    },
    synthetic_steps: {
      status: "available",
      data: {
        timezone: "Europe/Rome",
        referenceDate: "2026-12-02",
        todaySteps: 4582,
        trailing7DayAverageSteps: 4320,
        dailySeries: [
          { date: "2026-11-30", steps: 4120 },
          { date: "2026-12-01", steps: 4258 },
          { date: "2026-12-02", steps: 4582 },
        ],
        recordedAt: "2026-12-02T10:30:00Z",
        sourceMeta: {
          isSynthetic: true,
          source: "synthetic_demo_fixture",
          labelIt: "Dato sintetico dimostrativo (non da dispositivo reale)",
          disclaimerIt:
            "I passi mostrati sono dati sintetici di dimostrazione e non provengono da un dispositivo indossabile reale.",
        },
      },
    },
    recorded_activity_index: {
      status: "available",
      data: {
        timezone: "Europe/Rome",
        windowDays: 28,
        windowStartDate: "2026-11-05",
        windowEndDate: "2026-12-02",
        minimumRequiredDays: 3,
        confirmedAttendedEventsCount: 4,
        distinctAttendanceDaysCount: 4,
        countedParticipationStatus: "attended",
        band: "moderate_recorded_activity",
        labelIt: "Attività registrata su Vicini nella media",
        nonClinicalDisclaimerIt: CAREGIVER_NON_CLINICAL_DISCLAIMER_IT,
        computedAt: "2026-12-02T10:35:00Z",
      },
    },
    synthetic_location: {
      status: "not_shared",
      reasonIt: "La persona non ha condiviso la zona approssimativa.",
    },
  },
};

export const SYNTHETIC_CAREGIVER_SUMMARY_INSUFFICIENT_DATA: CaregiverSummaryResponse =
  {
    ...SYNTHETIC_CAREGIVER_SUMMARY_RESPONSE,
    grantedScopes: [
      "senior_summary",
      "recorded_activity_index",
      "synthetic_location",
    ],
    sections: {
      senior_summary:
        SYNTHETIC_CAREGIVER_SUMMARY_RESPONSE.sections.senior_summary,
      connections_count: {
        status: "not_shared",
        reasonIt: "La persona non ha condiviso il numero di conoscenze.",
      },
      upcoming_activities: {
        status: "not_shared",
        reasonIt: "La persona non ha condiviso le attività in programma.",
      },
      activity_history: {
        status: "not_shared",
        reasonIt: "La persona non ha condiviso lo storico delle attività.",
      },
      interests: {
        status: "not_shared",
        reasonIt: "La persona non ha condiviso gli interessi.",
      },
      synthetic_steps: {
        status: "not_shared",
        reasonIt: "La persona non ha condiviso i passi dimostrativi.",
      },
      recorded_activity_index: {
        status: "insufficient_data",
        reasonIt:
          "Dati insufficienti: servono almeno 3 giorni distinti con presenza confermata negli ultimi 28 giorni.",
      },
      synthetic_location: {
        status: "available",
        data: {
          neighborhood: "porta_venezia",
          approximateAreaLabelIt:
            "Zona Porta Venezia — Giardini Indro Montanelli (dato sintetico)",
          publicVenueId: "venue_pv_montanelli",
          publicLatitude: 45.4742,
          publicLongitude: 9.2008,
          observedAt: "2026-12-02T10:20:00Z",
          sourceMeta: {
            isSynthetic: true,
            source: "synthetic_demo_fixture",
            labelIt: "Posizione approssimativa sintetica dimostrativa",
            disclaimerIt:
              "Dato sintetico di dimostrazione basato su un luogo pubblico del quartiere: non rappresenta tracciamento GPS reale né un indirizzo privato.",
          },
        },
      },
    },
  };
