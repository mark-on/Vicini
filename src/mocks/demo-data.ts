import {
  ConnectionsListResponseSchema,
  DailyQuestionTodayResponseSchema,
  EventDetailDTOSchema,
  EventListResponseSchema,
  GetProfileResponseSchema,
  GetSessionResponseSchema,
  InvitationsListResponseSchema,
  OrganizationPlanDTOSchema,
  PUBLIC_NEIGHBORHOOD_MAP_CENTERS,
  PUBLIC_VENUE_PRESETS,
  SYNTHETIC_DAILY_QUESTION_TODAY,
  SYNTHETIC_PROFILE_RESPONSE,
  SYNTHETIC_SESSION_RESPONSE,
  type ConnectionsListResponse,
  type DailyQuestionTodayResponse,
  type DiscoverablePersonDTO,
  type EventDetailDTO,
  type EventListResponse,
  type EventSummaryDTO,
  type GetProfileResponse,
  type GetSessionResponse,
  type InvitationsListResponse,
  type ObjectiveType,
  type OrganizationPlanDTO,
} from "@/contracts";
import {
  CaregiverPermissionGrantsSchema,
  CaregiverSummaryDTOSchema,
  type CaregiverPermissionGrants,
  type CaregiverSummaryDTO,
} from "@/lib/caregiver-types";

function futureIso(daysAhead: number, hour: number, minute = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

function pastIso(daysAgo: number, hour: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
}

const VENUE_MONTANELLI = PUBLIC_VENUE_PRESETS[0]!;
const VENUE_MELZO = PUBLIC_VENUE_PRESETS[1]!;
const VENUE_BIBLIOTECA = PUBLIC_VENUE_PRESETS[2]!;
const VENUE_VALVASSORI = PUBLIC_VENUE_PRESETS[4]!;
const VENUE_ORTO = PUBLIC_VENUE_PRESETS[5]!;
const VENUE_GUASTALLA = PUBLIC_VENUE_PRESETS[11]!;

/**
 * Zod-validated synthetic fixtures used ONLY when NEXT_PUBLIC_USE_MOCKS=true
 * or when a P1 / T2.2 endpoint is not yet live on the server.
 * Never silently presented as real clinical or real-time user data.
 */
export const DEMO_SESSION: GetSessionResponse = GetSessionResponseSchema.parse(
  SYNTHETIC_SESSION_RESPONSE,
);

export const DEMO_PROFILE: GetProfileResponse = GetProfileResponseSchema.parse(
  SYNTHETIC_PROFILE_RESPONSE,
);

export const DEMO_DAILY_QUESTION: DailyQuestionTodayResponse =
  DailyQuestionTodayResponseSchema.parse({
    ...SYNTHETIC_DAILY_QUESTION_TODAY,
    scheduledDate: new Date().toISOString().slice(0, 10),
    question: {
      id: "dq_demo_today",
      category: "creativita_scoperta",
      promptIt: "Cosa ti andrebbe di fare oggi?",
      presentationType: "image_cards",
      options: [
        {
          optionId: "opt_passeggiare",
          labelIt: "Passeggiare",
          imageAssetPath: null,
          altTextIt: "Persona che passeggia nel parco",
          interestMappings: [{ tag: "passeggiate", delta: 0.3 }],
        },
        {
          optionId: "opt_dipingere",
          labelIt: "Dipingere",
          imageAssetPath: null,
          altTextIt: "Tavolozza e pennello per dipingere",
          interestMappings: [{ tag: "laboratorio_creativo", delta: 0.3 }],
        },
        {
          optionId: "opt_leggere",
          labelIt: "Leggere",
          imageAssetPath: null,
          altTextIt: "Libro aperto per un momento di lettura",
          interestMappings: [{ tag: "lettura", delta: 0.3 }],
        },
        {
          optionId: "opt_caffe",
          labelIt: "Un caffè insieme",
          imageAssetPath: null,
          altTextIt: "Tazzina di caffè caldo in compagnia",
          interestMappings: [{ tag: "caffe_chiacchiere", delta: 0.3 }],
        },
      ],
    },
  });

export const DEMO_EVENTS_DETAILED: EventDetailDTO[] = [
  EventDetailDTOSchema.parse({
    id: "evt_demo_caffe",
    title: "Caffè in compagnia",
    description:
      "Un momento sereno al mattino per fare due chiacchiere attorno a un caffè, conoscersi meglio e scambiare storie di quartiere.",
    categoryTag: "caffe_chiacchiere",
    secondaryTags: ["lettura"],
    venueId: VENUE_MELZO.id,
    neighborhood: VENUE_MELZO.neighborhood,
    venueName: VENUE_MELZO.venueName,
    locationLabel: VENUE_MELZO.locationLabel,
    publicLatitude: VENUE_MELZO.publicLatitude,
    publicLongitude: VENUE_MELZO.publicLongitude,
    startsAt: futureIso(1, 10, 0),
    endsAt: futureIso(1, 11, 30),
    maxParticipants: 8,
    participantCount: 4,
    spotsRemaining: 4,
    viewerStatus: "joined",
    accessibilityTags: ["senza_barriere", "posti_a_sedere", "ambiente_silenzioso"],
    organizerDisplayName: "Anna Conti",
    visibleParticipants: [
      { userId: "usr_anna", displayName: "Anna Conti" },
      { userId: "usr_maria", displayName: "Maria Rossi" },
      { userId: "usr_giuseppe", displayName: "Giuseppe Bianchi" },
    ],
  }),
  EventDetailDTOSchema.parse({
    id: "evt_demo_walk",
    title: "Passeggiata ai Giardini Montanelli",
    description:
      "Camminata lenta e piacevole lungo i viali alberati con soste sulle panchine e ritmo adatto a tutti.",
    categoryTag: "passeggiate",
    secondaryTags: ["giardinaggio"],
    venueId: VENUE_MONTANELLI.id,
    neighborhood: VENUE_MONTANELLI.neighborhood,
    venueName: VENUE_MONTANELLI.venueName,
    locationLabel: VENUE_MONTANELLI.locationLabel,
    publicLatitude: VENUE_MONTANELLI.publicLatitude,
    publicLongitude: VENUE_MONTANELLI.publicLongitude,
    startsAt: futureIso(3, 10, 0),
    endsAt: futureIso(3, 11, 30),
    maxParticipants: 10,
    participantCount: 4,
    spotsRemaining: 6,
    viewerStatus: "joined",
    accessibilityTags: ["senza_barriere", "ritmo_calmo", "vicino_mezzi"],
    organizerDisplayName: "Giuseppe Bianchi",
    visibleParticipants: [
      { userId: "usr_giuseppe", displayName: "Giuseppe Bianchi" },
      { userId: "usr_maria", displayName: "Maria Rossi" },
    ],
  }),
  EventDetailDTOSchema.parse({
    id: "evt_demo_painting",
    title: "Laboratorio di pittura e ceramica",
    description:
      "Incontro creativo in piccolo gruppo aperto anche a chi non ha mai provato. Materiali semplici e atmosfera accogliente.",
    categoryTag: "laboratorio_creativo",
    secondaryTags: ["cultura_musei"],
    venueId: VENUE_VALVASSORI.id,
    neighborhood: VENUE_VALVASSORI.neighborhood,
    venueName: VENUE_VALVASSORI.venueName,
    locationLabel: VENUE_VALVASSORI.locationLabel,
    publicLatitude: VENUE_VALVASSORI.publicLatitude,
    publicLongitude: VENUE_VALVASSORI.publicLongitude,
    startsAt: futureIso(5, 15, 0),
    endsAt: futureIso(5, 17, 0),
    maxParticipants: 8,
    participantCount: 3,
    spotsRemaining: 5,
    viewerStatus: "none",
    accessibilityTags: ["senza_barriere", "posti_a_sedere", "piccolo_gruppo"],
    organizerDisplayName: "Carlo Ferri",
    visibleParticipants: [{ userId: "usr_carlo", displayName: "Carlo Ferri" }],
  }),
  EventDetailDTOSchema.parse({
    id: "evt_demo_gardening",
    title: "Giardinaggio insieme all'Orto",
    description:
      "Cura delle piante aromatiche e piccoli consigli per il balcone in un ambiente tranquillo e ombreggiato.",
    categoryTag: "giardinaggio",
    secondaryTags: ["passeggiate"],
    venueId: VENUE_ORTO.id,
    neighborhood: VENUE_ORTO.neighborhood,
    venueName: VENUE_ORTO.venueName,
    locationLabel: VENUE_ORTO.locationLabel,
    publicLatitude: VENUE_ORTO.publicLatitude,
    publicLongitude: VENUE_ORTO.publicLongitude,
    startsAt: futureIso(6, 10, 30),
    endsAt: futureIso(6, 12, 0),
    maxParticipants: 6,
    participantCount: 2,
    spotsRemaining: 4,
    viewerStatus: "none",
    accessibilityTags: ["ritmo_calmo", "piccolo_gruppo"],
    organizerDisplayName: "Carlo Ferri",
    visibleParticipants: [{ userId: "usr_carlo", displayName: "Carlo Ferri" }],
  }),
  EventDetailDTOSchema.parse({
    id: "evt_demo_reading",
    title: "Circolo di lettura del pomeriggio",
    description:
      "Lettura condivisa di racconti brevi italiani con discussione calma e spazio per ascoltare o intervenire liberamente.",
    categoryTag: "lettura",
    secondaryTags: ["caffe_chiacchiere"],
    venueId: VENUE_BIBLIOTECA.id,
    neighborhood: VENUE_BIBLIOTECA.neighborhood,
    venueName: VENUE_BIBLIOTECA.venueName,
    locationLabel: VENUE_BIBLIOTECA.locationLabel,
    publicLatitude: VENUE_BIBLIOTECA.publicLatitude,
    publicLongitude: VENUE_BIBLIOTECA.publicLongitude,
    startsAt: futureIso(4, 16, 0),
    endsAt: futureIso(4, 17, 30),
    maxParticipants: 10,
    participantCount: 5,
    spotsRemaining: 5,
    viewerStatus: "none",
    accessibilityTags: ["senza_barriere", "posti_a_sedere", "ambiente_silenzioso"],
    organizerDisplayName: "Lucia Moretti",
    visibleParticipants: [{ userId: "usr_lucia", displayName: "Lucia Moretti" }],
  }),
  EventDetailDTOSchema.parse({
    id: "evt_demo_past_walk",
    title: "Passeggiata d'autunno alla Guastalla",
    description:
      "Incontro già svolto al Giardino della Guastalla con pausa caffè e scambio di consigli di lettura.",
    categoryTag: "passeggiate",
    secondaryTags: ["lettura"],
    venueId: VENUE_GUASTALLA.id,
    neighborhood: VENUE_GUASTALLA.neighborhood,
    venueName: VENUE_GUASTALLA.venueName,
    locationLabel: VENUE_GUASTALLA.locationLabel,
    publicLatitude: VENUE_GUASTALLA.publicLatitude,
    publicLongitude: VENUE_GUASTALLA.publicLongitude,
    startsAt: pastIso(5, 10),
    endsAt: pastIso(5, 11),
    maxParticipants: 8,
    participantCount: 5,
    spotsRemaining: 3,
    viewerStatus: "joined",
    accessibilityTags: ["senza_barriere", "ritmo_calmo"],
    organizerDisplayName: "Giuseppe Bianchi",
    visibleParticipants: [
      { userId: "usr_giuseppe", displayName: "Giuseppe Bianchi" },
      { userId: "usr_maria", displayName: "Maria Rossi" },
    ],
  }),
];

export function toEventSummary(detail: EventDetailDTO): EventSummaryDTO {
  const { description, organizerDisplayName, visibleParticipants, ...summary } = detail;
  void description;
  void organizerDisplayName;
  void visibleParticipants;
  return summary;
}

export function getDemoEventList(): EventListResponse {
  return EventListResponseSchema.parse({
    events: DEMO_EVENTS_DETAILED.map(toEventSummary),
    total: DEMO_EVENTS_DETAILED.length,
    mapDefaults: PUBLIC_NEIGHBORHOOD_MAP_CENTERS.porta_venezia,
  });
}

export const DEMO_CONNECTIONS: ConnectionsListResponse =
  ConnectionsListResponseSchema.parse({
    accepted: [
      {
        relationshipId: "rel_maria_usr_giuseppe",
        otherUserId: "usr_giuseppe",
        displayName: "Giuseppe Bianchi",
        ageRange: "70-79",
        neighborhood: "porta_venezia",
        sharedInterests: ["passeggiate", "caffe_chiacchiere"],
        status: "accepted",
        createdAt: pastIso(20, 10),
      },
      {
        relationshipId: "rel_maria_usr_anna",
        otherUserId: "usr_anna",
        displayName: "Anna Conti",
        ageRange: "60-69",
        neighborhood: "citta_studi",
        sharedInterests: ["lettura", "laboratorio_creativo"],
        status: "accepted",
        createdAt: pastIso(15, 14),
      },
    ],
    pendingSent: [],
    pendingReceived: [],
  });

export const DEMO_INVITATIONS: InvitationsListResponse =
  InvitationsListResponseSchema.parse({
    invitations: [
      {
        id: "inv_demo_1",
        eventId: "evt_demo_painting",
        eventTitle: "Laboratorio di pittura e ceramica",
        eventCategoryTag: "laboratorio_creativo",
        eventNeighborhood: VENUE_VALVASSORI.neighborhood,
        eventLocationLabel: VENUE_VALVASSORI.locationLabel,
        eventStartsAt: futureIso(5, 15, 0),
        eventEndsAt: futureIso(5, 17, 0),
        inviterId: "usr_anna",
        inviterDisplayName: "Anna Conti",
        inviteeId: "usr_maria",
        inviteeDisplayName: "Maria Rossi",
        status: "pending",
        createdAt: pastIso(1, 17),
        respondedAt: null,
      },
    ],
  });

export const DEMO_DISCOVERABLE_PEOPLE: DiscoverablePersonDTO[] = [
  {
    userId: "usr_carlo",
    displayName: "Carlo Ferri",
    ageRange: "70-79",
    neighborhood: "brera",
    bioIt:
      "Appassionato di laboratori creativi, piccole passeggiate nei parchi e fotografia di quartiere.",
    sharedInterests: ["laboratorio_creativo", "passeggiate"],
    mutualConnectionsCount: 1,
    sharedPastEventsCount: 1,
  },
  {
    userId: "usr_lucia",
    displayName: "Lucia Moretti",
    ageRange: "80+",
    neighborhood: "porta_romana",
    bioIt:
      "Ama i circoli di lettura tranquilli, i luoghi accessibili senza barriere e un buon tè in compagnia.",
    sharedInterests: ["lettura", "caffe_chiacchiere"],
    mutualConnectionsCount: 1,
    sharedPastEventsCount: 0,
  },
];

/**
 * Generates a Zod-validated demo OrganizationPlanDTO ONLY when the real
 * POST /api/planner/organize route (T2.2) is not mounted yet.
 */
export function buildDemoOrganizationPlan(
  objectiveType: ObjectiveType,
  liveEvents: EventSummaryDTO[],
): OrganizationPlanDTO {
  const now = new Date();
  const expires = new Date(now.getTime() + 15 * 60 * 1000);
  const candidateEvents = liveEvents.filter(
    (e) => e.viewerStatus === "none" && e.spotsRemaining > 0 && Date.parse(e.startsAt) > Date.now(),
  );
  const fallbackEvents = DEMO_EVENTS_DETAILED.filter((e) => e.viewerStatus === "none").map(
    toEventSummary,
  );
  const eventsPool = candidateEvents.length > 0 ? candidateEvents : fallbackEvents;

  if (objectiveType === "discover_people") {
    const carlo = DEMO_DISCOVERABLE_PEOPLE[0]!;
    return OrganizationPlanDTOSchema.parse({
      status: "proposals_ready",
      objectiveType,
      decisionSource: "deterministic_fallback",
      fallbackReasonCode: "PROVIDER_UNCONFIGURED",
      adaptedFromDailyQuestion: true,
      dataSufficiency: "sufficient",
      generatedAt: now.toISOString(),
      proposalExpiresAt: expires.toISOString(),
      stateFingerprint: "demo_fp_people_001",
      overallStrategyIt:
        "Ti propongo persone del tuo quartiere o zone vicine che hanno scelto di rendersi scopribili e condividono interessi affini.",
      proposals: [
        {
          proposalId: `prop_demo_person_${carlo.userId}`,
          proposalType: "discoverable_person",
          requiresConfirmationAction: "request_connection",
          engineRank: 1,
          noveltyBucket: "stretch",
          balanceGoal: "EXPAND_SOCIAL_CIRCLE",
          overrideTopRankReason: "NONE_TOP_RANK",
          citedEvidenceIds: ["ev_01", "ev_02"],
          reasonsIt: [
            "Ha scelto di essere scopribile e vive in una zona vicina (Brera).",
            "Condividete interesse per laboratori creativi e incontri tranquilli.",
          ],
          person: carlo,
        },
      ],
    });
  }

  if (objectiveType === "organize_neighbors_activity") {
    return OrganizationPlanDTOSchema.parse({
      status: "proposals_ready",
      objectiveType,
      decisionSource: "deterministic_fallback",
      fallbackReasonCode: "PROVIDER_UNCONFIGURED",
      adaptedFromDailyQuestion: true,
      dataSufficiency: "sufficient",
      generatedAt: now.toISOString(),
      proposalExpiresAt: expires.toISOString(),
      stateFingerprint: "demo_fp_neighbors_001",
      overallStrategyIt:
        "Ho preparato una bozza di piccolo incontro in un luogo pubblico del quartiere con i tuoi vicini connessi. Nessun evento o invito viene creato finché non confermi.",
      proposals: [
        {
          proposalId: "prop_demo_neighbor_draft_1",
          proposalType: "neighbor_activity_draft",
          requiresConfirmationAction: "create_and_invite_event",
          engineRank: 1,
          noveltyBucket: "familiar",
          balanceGoal: "GROUP_HARMONY",
          overrideTopRankReason: "STRONGER_GROUP_HARMONY",
          citedEvidenceIds: ["ev_01", "ev_02"],
          reasonsIt: [
            "Luogo pubblico e accessibile in Porta Venezia (Centro Civico Via Melzo).",
            "Coinvolge solo persone già connesse; ogni invitato deciderà liberamente se partecipare.",
          ],
          activityDraft: {
            title: "Caffè e letture brevi in Porta Venezia",
            description:
              "Un piccolo ritrovo rilassato al Centro Civico per bere qualcosa insieme e chiacchierare con calma.",
            categoryTag: "caffe_chiacchiere",
            venueId: VENUE_MELZO.id,
            neighborhood: VENUE_MELZO.neighborhood,
            venueName: VENUE_MELZO.venueName,
            locationLabel: VENUE_MELZO.locationLabel,
            publicLatitude: VENUE_MELZO.publicLatitude,
            publicLongitude: VENUE_MELZO.publicLongitude,
            startsAt: futureIso(2, 10, 0),
            endsAt: futureIso(2, 11, 30),
            maxParticipants: 6,
            accessibilityTags: ["senza_barriere", "posti_a_sedere", "piccolo_gruppo"],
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
              "Giuseppe ha condiviso disponibilità compatibile al mattino; Anna riceverà un invito libero da confermare.",
          },
        },
      ],
    });
  }

  const topTwo = eventsPool.slice(0, 2);
  if (topTwo.length === 0) {
    return OrganizationPlanDTOSchema.parse({
      status: "no_feasible_options",
      objectiveType,
      decisionSource: "not_applicable_empty",
      emptyReasonCode: "NO_UPCOMING_EVENTS",
      adaptedFromDailyQuestion: false,
      dataSufficiency: "limited",
      generatedAt: now.toISOString(),
      proposalExpiresAt: expires.toISOString(),
      stateFingerprint: "demo_fp_empty_001",
      overallStrategyIt:
        "Al momento non ci sono nuove attività aperte con posti disponibili. Puoi crearne una tu dalla sezione Eventi.",
      proposals: [],
    });
  }

  return OrganizationPlanDTOSchema.parse({
    status: "proposals_ready",
    objectiveType,
    decisionSource: "deterministic_fallback",
    fallbackReasonCode: "PROVIDER_UNCONFIGURED",
    adaptedFromDailyQuestion: true,
    dataSufficiency: "sufficient",
    generatedAt: now.toISOString(),
    proposalExpiresAt: expires.toISOString(),
    stateFingerprint: "demo_fp_activities_001",
    overallStrategyIt:
      "Ho scelto proposte tranquille e vicine a te, bilanciando i tuoi interessi abituali con una novità leggera.",
    proposals: topTwo.map((evt, idx) => ({
      proposalId: `prop_demo_event_${evt.id}`,
      proposalType: "existing_event" as const,
      requiresConfirmationAction: "join_event" as const,
      engineRank: idx + 1,
      noveltyBucket: idx === 0 ? ("familiar" as const) : ("stretch" as const),
      balanceGoal: idx === 0 ? ("COMFORT_AND_FAMILIARITY" as const) : ("GENTLE_NOVELTY" as const),
      overrideTopRankReason: idx === 0 ? ("NONE_TOP_RANK" as const) : ("BETTER_NOVELTY_BALANCE" as const),
      citedEvidenceIds: ["ev_01", "ev_02"],
      reasonsIt: [
        idx === 0
          ? "Si svolge in un luogo pubblico accessibile vicino al tuo quartiere."
          : "Una proposta nuova e delicata per scoprire un hobby in piccolo gruppo.",
        `Ci sono ancora ${evt.spotsRemaining} posti disponibili, con ritmo sereno.`,
      ],
      event: evt,
    })),
  });
}


/**
 * Used ONLY when NEXT_PUBLIC_USE_MOCKS=true for offline UI preview.
 * Demonstrates server-enforced ProtectedSection states and the approved
 * 28-day recorded social activity indicator (no 0-100 sociality score).
 */
export function buildDemoCaregiverSummary(): CaregiverSummaryDTO {
  const upcoming = DEMO_EVENTS_DETAILED.filter(
    (e) =>
      (e.viewerStatus === "joined" || e.viewerStatus === "organizer") &&
      Date.parse(e.startsAt) > Date.now(),
  ).map(toEventSummary);
  const past = DEMO_EVENTS_DETAILED.filter(
    (e) => Date.parse(e.startsAt) <= Date.now(),
  ).map(toEventSummary);

  return CaregiverSummaryDTOSchema.parse({
    relationshipId: "rel_cg_luca_maria_demo",
    caregiverDisplayName: "Luca",
    seniorUserId: "usr_maria",
    seniorDisplayName: "Maria Rossi",
    seniorAgeRange: "70-79",
    nonClinicalDisclaimerIt:
      "Le informazioni mostrate riflettono esclusivamente le autorizzazioni attive e le attività registrate su Vicini. Non costituiscono una valutazione clinica o del benessere psicologico.",
    upcomingEvents: { status: "available", data: upcoming },
    pastEvents: { status: "available", data: past },
    connectionsCount: { status: "available", data: DEMO_CONNECTIONS.accepted.length },
    interestsAndPreferences: {
      status: "available",
      data: {
        interests: DEMO_PROFILE.explicitInterests,
        socialActivityPace: DEMO_PROFILE.profile.socialActivityPace,
        noveltyPreference: DEMO_PROFILE.profile.noveltyPreference,
        requiresStepFreeAccess: DEMO_PROFILE.profile.requiresStepFreeAccess,
        discoverable: DEMO_PROFILE.profile.discoverable,
      },
    },
    recordedSocialActivity: {
      status: "available",
      data: {
        level: "regular_recorded_activity",
        labelIt: "Attività sociale registrata regolare",
        confirmedActivitiesCount: 3,
        referencePeriodDays: 28,
        baselineDescriptionIt:
          "Basato su 3 partecipazioni confermate su Vicini nel periodo di riferimento degli ultimi 28 giorni.",
        nonClinicalDisclaimerIt:
          "Indicatore descrittivo delle attività confermate nell'app; non misura salute mentale, umore o solitudine.",
      },
    },
    syntheticSteps: {
      status: "available",
      data: {
        dailySteps: 4582,
        sourceKind: "synthetic_demo",
        sourceLabelIt: "Fonte sintetica dimostrativa (nessun sensore fisico)",
      },
    },
    syntheticLocation: {
      status: "available",
      data: {
        neighborhood: "porta_venezia",
        approximateAreaLabelIt: "Zona indicativa: Porta Venezia",
        sourceKind: "synthetic_demo",
        sourceLabelIt: "Posizione approssimativa sintetica (nessun GPS reale)",
      },
    },
    notifications: {
      status: "available",
      data: [
        {
          id: "cg_notif_1",
          kind: "activity_joined",
          titleIt: "Partecipazione confermata a un'attività",
          bodyIt: "Maria partecipa a Caffè in compagnia in Porta Venezia.",
          createdAt: pastIso(0, 9),
          read: false,
          sourceKind: "recorded_activity",
        },
        {
          id: "cg_notif_2",
          kind: "new_connection",
          titleIt: "Aggiornamento conoscenze autorizzate",
          bodyIt: "Maria mantiene attive 2 conoscenze nel quartiere.",
          createdAt: pastIso(1, 16),
          read: true,
          sourceKind: "synthetic_demo",
        },
        {
          id: "cg_notif_3",
          kind: "vic_suggestion",
          titleIt: "Spunto di Vic (non vincolante)",
          bodyIt:
            "Un piccolo laboratorio creativo di quartiere potrebbe essere affine agli interessi condivisi.",
          createdAt: pastIso(1, 11),
          read: true,
          sourceKind: "synthetic_demo",
        },
      ],
    },
  });
}

export function buildDemoCaregiverPermissions(): CaregiverPermissionGrants {
  return CaregiverPermissionGrantsSchema.parse({
    relationshipId: "rel_cg_luca_maria_demo",
    caregiverDisplayName: "Luca",
    status: "active",
    scopes: {
      upcomingEvents: true,
      connectionsCount: true,
      interestsAndPreferences: true,
      recordedSocialActivity: true,
      syntheticSteps: true,
      syntheticLocation: true,
      notifications: true,
    },
  });
}
