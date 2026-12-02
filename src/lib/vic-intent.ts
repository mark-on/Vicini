import type {
  NoveltyPreference,
  ObjectiveType,
  PreferredDayGroup,
  SocialDiscoveryGoal,
  VicIntentKind,
} from "@/contracts";
import { isExplicitEventCreationRequest } from "./vic-event-draft";

export type VicRefinementKind =
  | "another_activity"
  | "calmer_or_familiar"
  | "more_exploratory"
  | "weekend"
  | "weekday"
  | "any_day";

export type VicRouteResult =
  | {
      intentKind: Extract<VicIntentKind, "organize_request">;
      workflow: "llm_organizer";
      objectiveType: ObjectiveType;
      socialGoal?: SocialDiscoveryGoal;
      noveltyOverride?: NoveltyPreference;
      preferredDayGroup?: PreferredDayGroup;
      strictTimeConstraint?: boolean;
    }
  | {
      intentKind: Extract<VicIntentKind, "organize_request">;
      workflow: "user_event_draft";
      draftAction: "start" | "update" | "cancel";
    }
  | {
      intentKind: Extract<VicIntentKind, "refine_previous">;
      refinement?: VicRefinementKind;
      unsupportedReason?: "time_of_day" | "unsupported_filter";
      unsupportedReplyIt?: string;
      repeatLast?: boolean;
    }
  | {
      intentKind: Extract<VicIntentKind, "explain_proposals">;
    }
  | {
      intentKind: Extract<VicIntentKind, "app_help">;
      replyIt: string;
    }
  | {
      intentKind: Extract<VicIntentKind, "clarification_needed">;
      replyIt: string;
    }
  | {
      intentKind: Extract<VicIntentKind, "out_of_domain">;
      replyIt: string;
    };

export const VIC_OUT_OF_DOMAIN_REPLY_IT =
  "Sono Vic, il tuo assistente per organizzare attività e momenti da trascorrere insieme. Posso aiutarti a trovare un evento, organizzare un incontro o utilizzare Vicini.";

export const VIC_UNSUPPORTED_TIME_REPLY_IT =
  "Dalla chat posso filtrare per giorni feriali o fine settimana, attività più tranquille o nuove idee, ma non per singola fascia oraria come mattino, pomeriggio o sera. Puoi salvare la tua fascia preferita nel Profilo o vedere tutti gli orari in Scopri.";

export const VIC_UNSUPPORTED_FILTER_REPLY_IT =
  "Dalla chat posso aggiornare solo questi criteri: attività più tranquille, nuove idee, giorni feriali, fine settimana oppure altre proposte. Puoi esplorare tutti gli altri dettagli nella sezione Scopri.";

export const VIC_CLARIFICATION_REPLY_IT =
  "Dimmi pure cosa preferisci fare: cercare un'attività per te, partecipare a un evento per fare nuove conoscenze oppure organizzare un incontro con i tuoi amici.";

function hasPhrase(text: string, pattern: string): boolean {
  const re = new RegExp(`(?:^|[^\\p{L}])${pattern}(?=$|[^\\p{L}])`, "iu");
  return re.test(text);
}

/**
 * Deterministic DEC-20 Italian domain router conforming strictly to
 * `VicIntentKindSchema`.
 *
 * Precedence guarantees:
 * 1. Repeat / explain / strict out-of-domain / static app help.
 * 2. Active user-directed event draft cancel or update (including exact times
 *    like "No, preferisco alle 16." before unsupported recommendation filters!).
 * 3. Explicit user-directed event creation ("Organizza una partita a carte
 *    domani alle 15.", "Vorrei creare un pranzo con i miei amici domenica.")
 *    ALWAYS takes precedence over unsupported time-of-day refinements.
 * 4. Generic recommendation requests ("Organizza qualcosa per me.") use the
 *    LLM Organizer workflow (`workflow: "llm_organizer"`).
 */
export function routeVicMessage(
  text: string,
  hasActivePlan = false,
  hasActiveEventDraft = false,
): VicRouteResult {
  const normalized = text.trim().toLowerCase();
  if (!normalized) {
    return {
      intentKind: "clarification_needed",
      replyIt: VIC_CLARIFICATION_REPLY_IT,
    };
  }

  // 1. Repeat last assistant response (local, zero LLM)
  if (
    hasPhrase(
      normalized,
      "(?:ripeti(?:\\s+quello\\s+che\\s+hai\\s+detto)?|puoi\\s+ripetere|ridimmi|non\\s+ho\\s+capito\\s+ripeti|rileggi)",
    )
  ) {
    return {
      intentKind: "refine_previous",
      repeatLast: true,
    };
  }

  // 2. Explain proposals using validated server-rendered reasons (local, zero LLM)
  if (
    hasPhrase(
      normalized,
      "(?:perch[eé]\\s+quest[aeo]\\s+propost[ae]|perch[eé]\\s+(?:questo|questa|questi|me\\s+l[oi]\\s+proponi|hai\\s+scelto)|spiegami\\s+perch[eé]|come\\s+mai\\s+quest[aeoi]|motivo\\s+della\\s+proposta)",
    )
  ) {
    return {
      intentKind: "explain_proposals",
    };
  }

  // 3. Explicit out-of-domain guard (weather, recipes, math, politics, health/medicine, TV/news, trivia)
  const isExplicitOutOfDomain =
    hasPhrase(
      normalized,
      "(?:che\\s+tempo\\s+fa|previsioni\\s+meteo|meteo|piover[àa]|temperatura|capitale\\s+(?:della|dello|del|di|d['’])|ricetta|come\\s+si\\s+(?:fa|cucina)|cucinare\\s+(?:la|il|un)|medicina|farmaco|mal\\s+di\\s+testa|dolore|sintomi|diagnosi|dottore|ospedale|partita\\s+di\\s+calcio|calcio|borsa|azioni|politica|elezioni|barzelletta|poesia|traduci|che\\s+ore\\s+sono|che\\s+giorno\\s+[èe]|quanto\\s+fa\\s+\\d|notizie\\s+dal\\s+mondo|sanremo|televisione|in\\s+tv|oroscopo|pensione|bolletta)",
    ) || /^\s*\d+\s*[+\-*/x]\s*\d+/i.test(normalized);

  const hasViciniDomainAnchor = hasPhrase(
    normalized,
    "(?:vicini|evento|eventi|attivit[àa]|incontro|incontri|passeggiat[ae]|caff[èe]|lettura|laboratorio|giardinaggio|mappa|invit[oi]|profilo|conoscenz[ae]|vicino|vicine|quartiere|compagnia|uscire|gruppo|amic[oi]|carte|burraco|briscola|pranzo|cena|merenda)",
  );

  if (isExplicitOutOfDomain && !hasViciniDomainAnchor) {
    return {
      intentKind: "out_of_domain",
      replyIt: VIC_OUT_OF_DOMAIN_REPLY_IT,
    };
  }

  // 4. Static application help (local, zero LLM)
  if (
    hasPhrase(
      normalized,
      "(?:come\\s+funziona(?:\\s+vicini)?|cosa\\s+sai\\s+fare|cosa\\s+puoi\\s+fare|come\\s+(?:si\\s+)?(?:usa|crea|creo|vedo|modifico|apro|trovo)|dove\\s+(?:vedo|trovo|sono)\\s+(?:i\\s+miei\\s+)?(?:invit[oi]|consens[oi]|impostazioni|mappa|domanda\\s+del\\s+giorno)|spiegami\\s+vicini|guida|domanda\\s+del\\s+giorno)",
    )
  ) {
    if (hasPhrase(normalized, "(?:mappa|elenco|scopri)")) {
      return {
        intentKind: "app_help",
        replyIt:
          "Nella sezione Scopri trovi l'elenco e la mappa degli eventi del quartiere.",
      };
    }
    if (
      hasPhrase(
        normalized,
        "(?:privacy|consens[oi]|caregiver|impostazioni|profilo)",
      )
    ) {
      return {
        intentKind: "app_help",
        replyIt:
          "Nella sezione Profilo puoi gestire i tuoi interessi, le tue conoscenze e i consensi di privacy in qualsiasi momento.",
      };
    }
    if (hasPhrase(normalized, "(?:crea|creo|invit[oi]|eventi)")) {
      return {
        intentKind: "app_help",
        replyIt:
          "Nella sezione Eventi vedi i tuoi prossimi appuntamenti, gli inviti ricevuti e puoi creare un nuovo evento in un luogo pubblico — oppure puoi chiedermi direttamente qui in chat di crearne uno.",
      };
    }
    return {
      intentKind: "app_help",
      replyIt:
        "Con Vicini puoi scoprire eventi in Scopri, gestire gli inviti in Eventi, chiedermi proposte su misura oppure creare un evento insieme a me in un luogo pubblico.",
    };
  }

  // 5. Generic recommendation requests MUST break out of any abandoned draft
  //    e.g. "Organizza qualcosa per me." -> Workflow A (LLM Organizer)
  const isGenericForMeRequest = hasPhrase(
    normalized,
    "(?:organizz(?:a|ami)|trova|cerca|proponi|consiglia)\\s+(?:qualcosa|un['’]?\\s*attivit[àa])\\s+per\\s+me",
  );
  if (isGenericForMeRequest) {
    return {
      intentKind: "organize_request",
      workflow: "llm_organizer",
      objectiveType: "discover_activities",
      socialGoal: "balanced_activities",
    };
  }

  // 6. Explicit user-directed event creation (Workflow B) — checked BEFORE
  //    recommendation time-of-day refinements so exact times like "domani alle 15"
  //    start an event creation draft rather than an unsupported refinement error.
  if (isExplicitEventCreationRequest(normalized)) {
    return {
      intentKind: "organize_request",
      workflow: "user_event_draft",
      draftAction: "start",
    };
  }

  // 7. Active event draft cancellation or field update/correction (e.g. "No, preferisco alle 16.")
  if (hasActiveEventDraft) {
    if (
      hasPhrase(
        normalized,
        "(?:annulla(?:\\s+bozza|\\s+tutto)?|lascia\\s+stare|non\\s+importa|ricomincia|basta\\s+cos[ìi]|cancella\\s+bozza)",
      )
    ) {
      return {
        intentKind: "organize_request",
        workflow: "user_event_draft",
        draftAction: "cancel",
      };
    }

    // Unless user explicitly switches to a generic recommendation starter, treat
    // follow-up inputs (dates, times, venues, participants, corrections) as draft updates.
    const switchesToGenericDiscovery =
      hasPhrase(
        normalized,
        "(?:trova\\s+un['’]?attivit[àa]|vorrei\\s+fare\\s+nuove\\s+conoscenze|organizza\\s+qualcosa\\s+con\\s+i\\s+miei\\s+amici|mostrami\\s+un['’]?altra\\s+attivit[àa])",
      );

    if (!switchesToGenericDiscovery) {
      return {
        intentKind: "organize_request",
        workflow: "user_event_draft",
        draftAction: "update",
      };
    }
  }

  // 8. Unsupported refinements on recommendation plans (honest limitation, zero false memory)
  if (
    hasPhrase(
      normalized,
      "(?:al\\s+mattino|di\\s+mattina|la\\s+mattina|stamattina|al\\s+pomeriggio|di\\s+pomeriggio|il\\s+pomeriggio|alla\\s+sera|di\\s+sera|stasera|alle\\s+\\d{1,2})",
    )
  ) {
    return {
      intentKind: "refine_previous",
      unsupportedReason: "time_of_day",
      unsupportedReplyIt: VIC_UNSUPPORTED_TIME_REPLY_IT,
    };
  }

  if (
    hasPhrase(
      normalized,
      "(?:solo\\s+gratuit[oi]|gratis|prezzo|quanto\\s+costa|autobus|tram|metro|parcheggio|distanza\\s+massima|entro\\s+\\d+\\s*(?:km|metri))",
    )
  ) {
    return {
      intentKind: "refine_previous",
      unsupportedReason: "unsupported_filter",
      unsupportedReplyIt: VIC_UNSUPPORTED_FILTER_REPLY_IT,
    };
  }

  // 9. Supported conversational follow-ups on recommendations
  if (
    hasPhrase(
      normalized,
      "(?:mostrami\\s+un['’]?altra|un['’]?altra\\s+attivit[àa]|un\\s+altro\\s+evento|altre\\s+proposte|qualcos['’]?altro|cambia\\s+proposta|altra\\s+opzione|non\\s+mi\\s+convince)",
    )
  ) {
    return { intentKind: "refine_previous", refinement: "another_activity" };
  }

  if (
    hasPhrase(
      normalized,
      "(?:pi[ùu]\\s+tranquill[oaie]|pi[ùu]\\s+calm[oaie]|meno\\s+impegnativ[oaie]|qualcosa\\s+di\\s+familiare|attivit[àa]\\s+familiari|ritmo\\s+pi[ùu]\\s+lento)",
    )
  ) {
    return { intentKind: "refine_previous", refinement: "calmer_or_familiar" };
  }

  if (
    hasPhrase(
      normalized,
      "(?:qualcosa\\s+di\\s+nuovo|proponimi\\s+una\\s+novit[àa]|vorrei\\s+provare\\s+novit[àa]|qualcosa\\s+di\\s+diverso)",
    )
  ) {
    return { intentKind: "refine_previous", refinement: "more_exploratory" };
  }

  if (
    hasPhrase(
      normalized,
      "(?:(?:nel|il|di)\\s+fine\\s+settimana|weekend|sabato|domenica)",
    ) &&
    !hasPhrase(normalized, "organizz(?:a|o|iamo|are)")
  ) {
    return { intentKind: "refine_previous", refinement: "weekend" };
  }

  if (
    hasPhrase(
      normalized,
      "(?:(?:nei|in)\\s+giorni\\s+feriali|durante\\s+la\\s+settimana|in\\s+settimana)",
    ) &&
    !hasPhrase(normalized, "organizz(?:a|o|iamo|are)")
  ) {
    return { intentKind: "refine_previous", refinement: "weekday" };
  }

  // 10. Executable DEC-20 planner requests (Workflow A — LLM Organizer)
  const hasExplicitOrganizeVerb =
    hasPhrase(normalized, "organizz(?:a|o|iamo|are)") ||
    hasPhrase(normalized, "invit(?:a|o|iamo|are)") ||
    hasPhrase(normalized, "prepariamo");

  const hasMaintainIntent = hasPhrase(
    normalized,
    "(?:mant(?:ieni|engo|enere)\\s+i?\\s*contatt[io]|tenersi\\s+in\\s+contatto|risentire|rivedere|coltivare\\s+i?\\s*rapport[io]|sentire\\s+i\\s+miei)",
  );
  if (hasMaintainIntent && !hasExplicitOrganizeVerb) {
    return {
      intentKind: "organize_request",
      workflow: "llm_organizer",
      objectiveType: "maintain_relationships",
    };
  }

  const hasNeighborGroupRef = hasPhrase(
    normalized,
    "(?:con\\s+i\\s+miei\\s+(?:vicini|amici)|con\\s+i\\s+(?:vicini|amici)|per\\s+i\\s+miei\\s+(?:vicini|amici)|ai\\s+miei\\s+(?:vicini|amici)|insieme\\s+ai\\s+(?:vicini|amici)|con\\s+le\\s+mie\\s+conoscenze|attivit[àa]\\s+di\\s+gruppo)",
  );

  const preferredDayGroup: PreferredDayGroup | undefined = hasPhrase(
    normalized,
    "(?:fine\\s+settimana|weekend|sabato|domenica)",
  )
    ? "weekend"
    : hasPhrase(normalized, "(?:giorni\\s+feriali|durante\\s+la\\s+settimana)")
      ? "weekday"
      : undefined;

  const noveltyOverride: NoveltyPreference | undefined = hasPhrase(
    normalized,
    "(?:tranquill[oaie]|familiare|familiari|calmo|calma)",
  )
    ? "familiar"
    : undefined;

  if (hasExplicitOrganizeVerb || hasNeighborGroupRef) {
    return {
      intentKind: "organize_request",
      workflow: "llm_organizer",
      objectiveType: "organize_neighbors_activity",
      ...(preferredDayGroup
        ? { preferredDayGroup, strictTimeConstraint: true }
        : {}),
      ...(noveltyOverride ? { noveltyOverride } : {}),
    };
  }

  // Canonical social expansion request:
  // objectiveType: "discover_activities", socialGoal: "meet_new_people_via_events"
  const hasNewConnectionsGoal = hasPhrase(
    normalized,
    "(?:(?:vorrei|voglio|mi\\s+piacerebbe)\\s+fare\\s+nuove\\s+conoscenze|fai\\s+nuove\\s+conoscenze|fare\\s+nuove\\s+conoscenze|nuove\\s+conoscenze|nuovi\\s+amici|fare\\s+amicizia|conoscere\\s+(?:nuove\\s+persone|gente|qualcuno)|incontrare\\s+(?:nuove\\s+)?persone|socializzare)",
  );
  if (hasNewConnectionsGoal) {
    return {
      intentKind: "organize_request",
      workflow: "llm_organizer",
      objectiveType: "discover_activities",
      socialGoal: "meet_new_people_via_events",
      ...(preferredDayGroup
        ? { preferredDayGroup, strictTimeConstraint: true }
        : {}),
      ...(noveltyOverride ? { noveltyOverride } : {}),
    };
  }

  const hasExploreHobbiesGoal = hasPhrase(
    normalized,
    "(?:nuov[oi]\\s+hobby|provare\\s+qualcosa\\s+di\\s+nuovo|scoprire\\s+(?:un\\s+nuovo\\s+)?hobby)",
  );
  if (hasExploreHobbiesGoal) {
    return {
      intentKind: "organize_request",
      workflow: "llm_organizer",
      objectiveType: "discover_activities",
      socialGoal: "explore_hobbies",
      ...(preferredDayGroup
        ? { preferredDayGroup, strictTimeConstraint: true }
        : {}),
      ...(noveltyOverride ? { noveltyOverride } : {}),
    };
  }

  // Activity / event discovery
  const hasExplicitActivityIntent =
    hasPhrase(
      normalized,
      "(?:trov(?:a|ami)|cerc(?:a|ami|o)|propon(?:i|imi)|consigli(?:a|ami)|vorrei\\s+fare|mi\\s+piacerebbe|voglio\\s+fare|quali|che|ci\\s+sono)\\s+.*?(?:attivit[àa]|event[oi]|incontr[oi]|passeggiat[ae]|caff[èe]|lettura|laboratori[oi]|giardinaggio|ceramica|pittura|muse[oi]|cinema|teatro|musica|carte|ginnastica|fotografia|qualcosa\\s+da\\s+fare|uscire)",
    ) ||
    hasPhrase(
      normalized,
      "(?:attivit[àa]\\s+vicin[aei]|event[oi]\\s+vicin[oi]|passeggiare|dipingere|leggere|un\\s+caff[èe]|giardinaggio|ceramica|pittura|lettura)",
    );

  if (hasExplicitActivityIntent) {
    return {
      intentKind: "organize_request",
      workflow: "llm_organizer",
      objectiveType: "discover_activities",
      socialGoal: "balanced_activities",
      ...(preferredDayGroup
        ? { preferredDayGroup, strictTimeConstraint: true }
        : {}),
      ...(noveltyOverride ? { noveltyOverride } : {}),
    };
  }

  if (hasActivePlan && hasPhrase(normalized, "(?:un['’]?altra|altra|altro|cambia)")) {
    return { intentKind: "refine_previous", refinement: "another_activity" };
  }

  // 11. Polite acknowledgement or ambiguous request
  if (hasPhrase(normalized, "(?:grazie|molto\\s+gentile)")) {
    return {
      intentKind: "app_help",
      replyIt:
        "Prego, è un piacere aiutarti! Quando vuoi possiamo cercare un altro evento o organizzare un incontro insieme.",
    };
  }

  const isAmbiguousGreetingOrVague = hasPhrase(
    normalized,
    "(?:ciao|buongiorno|buonasera|salve|ehi|hey|aiuto|aiutami|non\\s+so|dimmi\\s+tu|cosa\\s+mi\\s+proponi|forse|boh|ok|va\\s+bene|s[ìi]|no|qualcosa)",
  );

  if (isAmbiguousGreetingOrVague || hasViciniDomainAnchor) {
    return {
      intentKind: "clarification_needed",
      replyIt: VIC_CLARIFICATION_REPLY_IT,
    };
  }

  // 12. Strict fallback: unrelated inputs never route to discover_activities
  return {
    intentKind: "out_of_domain",
    replyIt: VIC_OUT_OF_DOMAIN_REPLY_IT,
  };
}
