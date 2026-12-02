import type {
  NoveltyPreference,
  ObjectiveType,
  PreferredDayGroup,
  SocialDiscoveryGoal,
  VicIntentKind,
} from "@/contracts";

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
      objectiveType: ObjectiveType;
      socialGoal?: SocialDiscoveryGoal;
      noveltyOverride?: NoveltyPreference;
      preferredDayGroup?: PreferredDayGroup;
      strictTimeConstraint?: boolean;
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
 * `VicIntentKindSchema`. Never forwards arbitrary out-of-domain or raw
 * transcripts as `discover_activities` fallback.
 */
export function routeVicMessage(
  text: string,
  hasActivePlan = false,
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
      "(?:che\\s+tempo\\s+fa|previsioni\\s+meteo|meteo|piover[àa]|temperatura|capitale\\s+d|ricetta|come\\s+si\\s+(?:fa|cucina)|cucinare\\s+(?:la|il|un)|medicina|farmaco|mal\\s+di\\s+testa|dolore|sintomi|diagnosi|dottore|ospedale|partita\\s+di|calcio|borsa|azioni|politica|elezioni|barzelletta|poesia|traduci|che\\s+ore\\s+sono|che\\s+giorno\\s+[èe]|quanto\\s+fa\\s+\\d|notizie\\s+dal\\s+mondo|sanremo|televisione|in\\s+tv|oroscopo|pensione|bolletta)",
    ) || /^\s*\d+\s*[+\-*/x]\s*\d+/i.test(normalized);

  const hasViciniDomainAnchor = hasPhrase(
    normalized,
    "(?:vicini|evento|eventi|attivit[àa]|incontro|incontri|passeggiat[ae]|caff[èe]|lettura|laboratorio|giardinaggio|mappa|invit[oi]|profilo|conoscenz[ae]|vicino|vicine|quartiere|compagnia|uscire|gruppo|amic[oi])",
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
          "Nella sezione Scopri trovi la mappa del quartiere e l'elenco degli eventi. Se preferisci leggere con calma senza usare la mappa, tocca Vista Elenco.",
      };
    }
    if (hasPhrase(normalized, "(?:privacy|consens[oi]|caregiver|impostazioni|profilo)")) {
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
          "Nella sezione Eventi vedi i tuoi prossimi appuntamenti, gli inviti ricevuti e puoi creare un nuovo evento in un luogo pubblico.",
      };
    }
    return {
      intentKind: "app_help",
      replyIt:
        "Con Vicini puoi rispondere alla Domanda del giorno nella Home, scoprire eventi su mappa o elenco in Scopri, gestire gli inviti in Eventi oppure chiedere a me di preparare proposte da confermare.",
    };
  }

  // 5. Unsupported refinements (honest limitation, zero false memory)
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

  // 6. Supported conversational follow-ups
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

  // 7. Executable DEC-20 planner requests (strictly event-centered)
  const hasExplicitOrganizeVerb =
    hasPhrase(normalized, "organizz(?:a|o|iamo|are)") ||
    hasPhrase(normalized, "invit(?:a|o|iamo|are)") ||
    hasPhrase(normalized, "prepariamo") ||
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
      intentKind: "organize_request",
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
      "(?:trova|cerca|cerco|proponi|consiglia|vorrei\\s+fare|mi\\s+piacerebbe|voglio\\s+fare|quali|che|ci\\s+sono)\\s+.*?(?:attivit[àa]|event[oi]|incontr[oi]|passeggiat[ae]|caff[èe]|lettura|laboratori[oi]|giardinaggio|ceramica|pittura|muse[oi]|cinema|teatro|musica|carte|ginnastica|fotografia|qualcosa\\s+da\\s+fare|uscire)",
    ) ||
    hasPhrase(
      normalized,
      "(?:attivit[àa]\\s+vicin[aei]|event[oi]\\s+vicin[oi]|passeggiare|dipingere|leggere|un\\s+caff[èe]|giardinaggio|ceramica|pittura|lettura)",
    );

  if (hasExplicitActivityIntent) {
    return {
      intentKind: "organize_request",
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

  // 8. Polite acknowledgement or ambiguous request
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

  // 9. Strict fallback: unrelated inputs never route to discover_activities
  return {
    intentKind: "out_of_domain",
    replyIt: VIC_OUT_OF_DOMAIN_REPLY_IT,
  };
}
