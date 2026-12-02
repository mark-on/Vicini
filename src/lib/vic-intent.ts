import type {
  NoveltyPreference,
  ObjectiveType,
  PreferredDayGroup,
} from "@/contracts";

export type VicSupportedObjectiveType = Exclude<
  ObjectiveType,
  "discover_people"
>;

export type VicRefinementKind =
  | "another_activity"
  | "calmer_or_familiar"
  | "more_exploratory"
  | "weekend"
  | "weekday"
  | "any_day";

export type VicRouteResult =
  | {
      kind: "planner_objective";
      objectiveType: VicSupportedObjectiveType;
      noveltyOverride?: NoveltyPreference;
      preferredDayGroup?: PreferredDayGroup;
      strictTimeConstraint?: boolean;
    }
  | {
      kind: "followup_refinement";
      refinement: VicRefinementKind;
    }
  | {
      kind: "unsupported_refinement";
      reasonCode: "time_of_day" | "unsupported_filter";
      replyIt: string;
    }
  | {
      kind: "repeat_last";
    }
  | {
      kind: "app_help";
      replyIt: string;
    }
  | {
      kind: "clarification_needed";
      replyIt: string;
    }
  | {
      kind: "out_of_domain";
      replyIt: string;
    };

export const VIC_OUT_OF_DOMAIN_REPLY_IT =
  "Sono Vic, il tuo assistente per organizzare attività e momenti da trascorrere insieme. Posso aiutarti a trovare un evento, organizzare un incontro o utilizzare Vicini.";

export const VIC_UNSUPPORTED_TIME_REPLY_IT =
  "Al momento dalla chat posso filtrare solo per giorni feriali o fine settimana, attività più tranquille o nuove proposte, ma non per singola fascia oraria come mattino, pomeriggio o sera. Puoi impostare le tue fasce orarie nel Profilo oppure controllare tutti gli orari in Scopri ed Eventi.";

export const VIC_UNSUPPORTED_FILTER_REPLY_IT =
  "Al momento dalla chat posso aggiornare solo questi criteri: attività più tranquille, nuove idee, giorni feriali, fine settimana oppure altre proposte. Per esplorare tutti i dettagli puoi usare i filtri nella sezione Scopri.";

export const VIC_CLARIFICATION_REPLY_IT =
  "Volentieri! Dimmi pure cosa preferisci fare: cercare un'attività vicino a te, trovare un evento per fare nuove conoscenze oppure organizzare un incontro con i tuoi vicini.";

function hasWord(text: string, pattern: string): boolean {
  const re = new RegExp(`(?:^|[^\\p{L}])${pattern}(?=$|[^\\p{L}])`, "iu");
  return re.test(text);
}

function hasPhrase(text: string, pattern: string): boolean {
  const re = new RegExp(`(?:^|[^\\p{L}])${pattern}(?=$|[^\\p{L}])`, "iu");
  return re.test(text);
}

/**
 * Deterministic, closed-world Italian router for Vic.
 * Never defaults unrelated or vague inputs to `discover_activities`,
 * never routes to `discover_people` (all discovery is event-centered),
 * and detects unsupported follow-ups honestly without invoking the LLM.
 */
export function routeVicMessage(
  text: string,
  hasActivePlan = false,
): VicRouteResult {
  const normalized = text.trim().toLowerCase();
  if (!normalized) {
    return {
      kind: "clarification_needed",
      replyIt: VIC_CLARIFICATION_REPLY_IT,
    };
  }

  // 1. Repeat last assistant message (local, zero LLM)
  if (
    hasPhrase(
      normalized,
      "(?:ripeti(?:\\s+quello\\s+che\\s+hai\\s+detto)?|puoi\\s+ripetere|ridimmi|non\\s+ho\\s+capito\\s+ripeti|rileggi)",
    )
  ) {
    return { kind: "repeat_last" };
  }

  // 2. Explicit out-of-domain guard (weather, recipes, math, politics, health/medicine, TV/news, trivia)
  const isExplicitOutOfDomain =
    hasPhrase(
      normalized,
      "(?:che\\s+tempo\\s+fa|previsioni\\s+meteo|meteo|piover[àa]|temperatura|capitale\\s+d|ricetta|come\\s+si\\s+(?:fa|cucina)|cucinare\\s+(?:la|il|un)|medicina|farmaco|mal\\s+di\\s+testa|dolore|sintomi|diagnosi|dottore|ospedale|partita\\s+di|calcio|borsa|azioni|politica|elezioni|barzelletta|poesia|traduci|che\\s+ore\\s+sono|che\\s+giorno\\s+[èe]|quanto\\s+fa\\s+\\d|notizie\\s+dal\\s+mondo|sanremo|televisione|in\\s+tv|oroscopo|pensione|bolletta)",
    ) ||
    /^\s*\d+\s*[+\-*/x]\s*\d+/i.test(normalized);

  // Allow Vicini-specific terms to rescue edge cases only if explicitly asking about events/app
  const hasViciniDomainAnchor = hasPhrase(
    normalized,
    "(?:vicini|evento|eventi|attivit[àa]|incontro|incontri|passeggiat[ae]|caff[èe]|lettura|laboratorio|giardinaggio|mappa|invit[oi]|profilo|conoscenz[ae]|vicino|vicine|quartiere|compagnia|uscire|gruppo)",
  );

  if (isExplicitOutOfDomain && !hasViciniDomainAnchor) {
    return {
      kind: "out_of_domain",
      replyIt: VIC_OUT_OF_DOMAIN_REPLY_IT,
    };
  }

  // 3. Static application help (local, zero LLM)
  if (
    hasPhrase(
      normalized,
      "(?:come\\s+funziona(?:\\s+vicini)?|cosa\\s+sai\\s+fare|cosa\\s+puoi\\s+fare|come\\s+(?:si\\s+)?(?:usa|crea|creo|vedo|modifico|apro|trovo)|dove\\s+(?:vedo|trovo|sono)\\s+(?:i\\s+miei\\s+)?(?:invit[oi]|consens[oi]|impostazioni|mappa|domanda\\s+del\\s+giorno)|spiegami\\s+vicini|guida|domanda\\s+del\\s+giorno)",
    )
  ) {
    if (hasPhrase(normalized, "(?:mappa|elenco|scopri)")) {
      return {
        kind: "app_help",
        replyIt:
          "Nella sezione Scopri trovi la mappa interattiva del quartiere e l'elenco semplice di tutti gli eventi. Se preferisci leggere con calma senza mappa, tocca Vista Elenco.",
      };
    }
    if (hasPhrase(normalized, "(?:privacy|consens[oi]|caregiver|impostazioni|profilo)")) {
      return {
        kind: "app_help",
        replyIt:
          "Nella sezione Profilo puoi gestire i tuoi interessi, le tue conoscenze e tutti i consensi di privacy in qualsiasi momento. Nessun dato o invito parte senza la tua scelta.",
      };
    }
    if (hasPhrase(normalized, "(?:crea|creo|invit[oi]|eventi)")) {
      return {
        kind: "app_help",
        replyIt:
          "Nella sezione Eventi vedi i tuoi prossimi appuntamenti, gli inviti ricevuti da accettare o rifiutare, e puoi creare un nuovo evento scegliendo un luogo pubblico del quartiere.",
      };
    }
    return {
      kind: "app_help",
      replyIt:
        "Con Vicini puoi rispondere alla Domanda del giorno nella Home, esplorare attività sulla mappa o in elenco in Scopri, gestire inviti in Eventi o chiedere a me di preparare proposte da confermare.",
    };
  }

  // 4. Unsupported conversational refinements (honest limitation, zero false memory)
  const mentionsTimeOfDay = hasPhrase(
    normalized,
    "(?:al\\s+mattino|di\\s+mattina|la\\s+mattina|stamattina|al\\s+pomeriggio|di\\s+pomeriggio|il\\s+pomeriggio|alla\\s+sera|di\\s+sera|stasera|alle\\s+\\d{1,2})",
  );
  if (mentionsTimeOfDay) {
    return {
      kind: "unsupported_refinement",
      reasonCode: "time_of_day",
      replyIt: VIC_UNSUPPORTED_TIME_REPLY_IT,
    };
  }

  const mentionsUnsupportedFilter = hasPhrase(
    normalized,
    "(?:solo\\s+gratuit[oi]|gratis|prezzo|quanto\\s+costa|autobus|tram|metro|parcheggio|distanza\\s+massima|entro\\s+\\d+\\s*(?:km|metri))",
  );
  if (mentionsUnsupportedFilter) {
    return {
      kind: "unsupported_refinement",
      reasonCode: "unsupported_filter",
      replyIt: VIC_UNSUPPORTED_FILTER_REPLY_IT,
    };
  }

  // 5. Supported conversational follow-ups (maintain current objective & apply contract-supported constraints)
  if (
    hasPhrase(
      normalized,
      "(?:mostrami\\s+un['’]?altra|un['’]?altra\\s+attivit[àa]|un\\s+altro\\s+evento|altre\\s+proposte|qualcos['’]?altro|cambia\\s+proposta|altra\\s+opzione|non\\s+mi\\s+convince)",
    )
  ) {
    return { kind: "followup_refinement", refinement: "another_activity" };
  }

  if (
    hasPhrase(
      normalized,
      "(?:pi[ùu]\\s+tranquill[oaie]|pi[ùu]\\s+calm[oaie]|meno\\s+impegnativ[oaie]|qualcosa\\s+di\\s+familiare|attivit[àa]\\s+familiari|ritmo\\s+pi[ùu]\\s+lento)",
    )
  ) {
    return { kind: "followup_refinement", refinement: "calmer_or_familiar" };
  }

  if (
    hasPhrase(
      normalized,
      "(?:qualcosa\\s+di\\s+nuovo|proponimi\\s+una\\s+novit[àa]|vorrei\\s+provare\\s+novit[àa]|qualcosa\\s+di\\s+diverso)",
    )
  ) {
    return { kind: "followup_refinement", refinement: "more_exploratory" };
  }

  if (
    hasPhrase(
      normalized,
      "(?:(?:nel|il|di)\\s+fine\\s+settimana|weekend|sabato|domenica)",
    ) &&
    !hasWord(normalized, "organizz(?:a|o|iamo|are)")
  ) {
    return { kind: "followup_refinement", refinement: "weekend" };
  }

  if (
    hasPhrase(
      normalized,
      "(?:(?:nei|in)\\s+giorni\\s+feriali|durante\\s+la\\s+settimana|in\\s+settimana)",
    ) &&
    !hasWord(normalized, "organizz(?:a|o|iamo|are)")
  ) {
    return { kind: "followup_refinement", refinement: "weekday" };
  }

  // 6. Core supported Vicini objectives (strictly activity/event-centered)
  const hasExplicitOrganizeVerb =
    hasWord(normalized, "organizz(?:a|o|iamo|are)") ||
    hasWord(normalized, "invit(?:a|o|iamo|are)") ||
    hasWord(normalized, "prepariamo") ||
    hasPhrase(
      normalized,
      "cre(?:a|iamo|are)\\s+(?:un|una|un['’]|uno)?\\s*(?:evento|attivit[àa]|incontro|gruppo)",
    );

  const hasMaintainIntent = hasPhrase(
    normalized,
    "(?:mant(?:ieni|engo|enere)\\s+i?\\s*contatt[io]|tenersi\\s+in\\s+contatto|risentire|rivedere|coltivare\\s+i?\\s*rapport[io]|sentire\\s+i\\s+miei)",
  );
  if (hasMaintainIntent && !hasExplicitOrganizeVerb) {
    return {
      kind: "planner_objective",
      objectiveType: "maintain_relationships",
    };
  }

  const hasNeighborGroupRef = hasPhrase(
    normalized,
    "(?:con\\s+i\\s+miei\\s+vicini|con\\s+i\\s+vicini|per\\s+i\\s+miei\\s+vicini|per\\s+i\\s+vicini|ai\\s+miei\\s+vicini|ai\\s+vicini|insieme\\s+ai\\s+vicini|tra\\s+vicini|con\\s+le\\s+mie\\s+conoscenze|attivit[àa]\\s+di\\s+gruppo)",
  );

  // Extract optional day/novelty hints if included in a full objective sentence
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
      kind: "planner_objective",
      objectiveType: "organize_neighbors_activity",
      ...(preferredDayGroup
        ? { preferredDayGroup, strictTimeConstraint: true }
        : {}),
      ...(noveltyOverride ? { noveltyOverride } : {}),
    };
  }

  // "Fai nuove conoscenze" -> event-centered organic meeting (NEVER discover_people!)
  const hasNewConnectionsViaEvents = hasPhrase(
    normalized,
    "(?:fai\\s+nuove\\s+conoscenze|fare\\s+nuove\\s+conoscenze|nuove\\s+conoscenze|nuovi\\s+amici|fare\\s+amicizia|conoscere\\s+(?:nuove\\s+persone|gente|qualcuno)|incontrare\\s+(?:nuove\\s+)?persone|nuov[oi]\\s+hobby|hobby\\s+e\\s+conoscenze|socializzare)",
  );
  if (hasNewConnectionsViaEvents) {
    return {
      kind: "planner_objective",
      objectiveType: "meet_new_people_via_activity",
      ...(preferredDayGroup
        ? { preferredDayGroup, strictTimeConstraint: true }
        : {}),
      ...(noveltyOverride ? { noveltyOverride } : {}),
    };
  }

  // Explicit activity/event discovery (proximity words like "vicine a me" stay here!)
  const hasExplicitActivityIntent = hasPhrase(
    normalized,
    "(?:trova|cerca|cerco|proponi|consiglia|vorrei\\s+fare|mi\\s+piacerebbe|voglio\\s+fare|quali|che|ci\\s+sono)\\s+.*?(?:attivit[àa]|event[oi]|incontr[oi]|passeggiat[ae]|caff[èe]|lettura|laboratori[oi]|giardinaggio|ceramica|pittura|muse[oi]|cinema|teatro|musica|carte|ginnastica|fotografia|qualcosa\\s+da\\s+fare|uscire)",
  ) ||
    hasPhrase(
      normalized,
      "(?:attivit[àa]\\s+vicin[aei]|event[oi]\\s+vicin[oi]|passeggiare|dipingere|leggere|un\\s+caff[èe]|giardinaggio|ceramica|pittura|lettura)",
    );

  if (hasExplicitActivityIntent) {
    return {
      kind: "planner_objective",
      objectiveType: "discover_activities",
      ...(preferredDayGroup
        ? { preferredDayGroup, strictTimeConstraint: true }
        : {}),
      ...(noveltyOverride ? { noveltyOverride } : {}),
    };
  }

  // If user gave a short refinement like "altra" while an active plan is open
  if (hasActivePlan && hasPhrase(normalized, "(?:un['’]?altra|altra|altro|cambia)")) {
    return { kind: "followup_refinement", refinement: "another_activity" };
  }

  // 7. Ambiguous greetings / hedges -> ask clarification locally
  if (hasPhrase(normalized, "(?:grazie|molto\\s+gentile)")) {
    return {
      kind: "app_help",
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
      kind: "clarification_needed",
      replyIt: VIC_CLARIFICATION_REPLY_IT,
    };
  }

  // 8. Any remaining non-Vicini utterance -> strict out-of-domain reply (never defaults to discover_activities)
  return {
    kind: "out_of_domain",
    replyIt: VIC_OUT_OF_DOMAIN_REPLY_IT,
  };
}

/**
 * Convenience helper returning the ObjectiveType when a message routes directly
 * to a planner objective, or `null` for local/out-of-domain/clarification routes.
 */
export function inferObjectiveFromText(
  text: string,
): VicSupportedObjectiveType | null {
  const routed = routeVicMessage(text, false);
  return routed.kind === "planner_objective" ? routed.objectiveType : null;
}
