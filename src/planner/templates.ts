import {
  ACCESSIBILITY_TAG_LABELS_IT,
  INTEREST_TAG_LABELS_IT,
  TIME_WINDOW_LABELS_IT,
  type BalanceGoalCode,
  type EmptyReasonCode,
  type EvidenceItemDTO,
} from "@/contracts";

/**
 * Audited, calm, plain-Italian templates rendered strictly server-side from
 * validated EvidenceItemDTO fields. The LLM never writes user-facing prose.
 */
export function renderEvidenceReasonIt(item: EvidenceItemDTO): string {
  switch (item.factCode) {
    case "DAILY_QUESTION_ALIGNMENT": {
      const label = INTEREST_TAG_LABELS_IT[item.factDetail.interestTag];
      return item.factDetail.daysAgo === 0
        ? `In linea con la tua risposta di oggi: ${label}`
        : `In linea con una tua risposta recente: ${label}`;
    }
    case "EXPLICIT_INTEREST_MATCH":
      return `Corrisponde al tuo interesse per ${INTEREST_TAG_LABELS_IT[item.factDetail.interestTag]}`;
    case "GENTLE_AFFINITY_BRIDGE":
      return `Una piccola novità vicina al tuo interesse per ${INTEREST_TAG_LABELS_IT[item.factDetail.fromInterestTag]}`;
    case "SAME_OR_ADJACENT_NEIGHBORHOOD":
      return item.factDetail.zoneProximity === "same_zone"
        ? "Nel tuo quartiere"
        : "In un quartiere vicino";
    case "AVAILABILITY_OVERLAP":
      return `Compatibile con la tua fascia preferita (${TIME_WINDOW_LABELS_IT[item.factDetail.timeWindowCode]})`;
    case "ACCESSIBILITY_FIT":
      return `Accessibilità indicata: ${ACCESSIBILITY_TAG_LABELS_IT[item.factDetail.accessibilityTag]}`;
    case "LOW_PRESSURE_SMALL_GROUP":
      return `Piccolo gruppo accogliente (massimo ${item.factDetail.maxParticipants} persone)`;
    case "NEW_PEOPLE_OPPORTUNITY":
      return "Opportunità di incontrare nuove persone iscritte dal quartiere (presenza non garantita)";
    case "FAMILIAR_FACE_PRESENT":
      return item.factDetail.familiarConnectionsCount === 1
        ? "Tra gli iscritti risulta una persona che già conosci (presenza non garantita)"
        : `Tra gli iscritti risultano ${item.factDetail.familiarConnectionsCount} persone che già conosci (presenza non garantita)`;
    case "MUTUAL_CONNECTION_BRIDGE":
      return item.factDetail.mutualConnectionsCount === 1
        ? "1 conoscenza in comune nel quartiere"
        : `${item.factDetail.mutualConnectionsCount} conoscenze in comune nel quartiere`;
    case "CO_ATTENDANCE_HISTORY":
      return item.factDetail.sharedPastEventsCount === 1
        ? "Risulta 1 precedente evento in comune (iscrizione o presenza)"
        : `Risultano ${item.factDetail.sharedPastEventsCount} precedenti eventi in comune (iscrizione o presenza)`;
    case "GROUP_SLOT_COMPATIBILITY": {
      const {
        confirmedCompatibleCount,
        unknownAvailabilityCount,
        totalGroupSize,
      } = item.factDetail;
      return unknownAvailabilityCount > 0
        ? `Orario compatibile con ${confirmedCompatibleCount} su ${totalGroupSize} persone (${unknownAvailabilityCount} da confermare)`
        : `Orario compatibile con ${confirmedCompatibleCount} su ${totalGroupSize} persone`;
    }
    case "GROUP_SHARED_AFFINITY":
      return `Buona affinità con gli interessi condivisi del gruppo (${INTEREST_TAG_LABELS_IT[item.factDetail.sharedInterestTag]})`;
    case "RELATIONSHIP_MAINTENANCE_DUE":
      return "Un'occasione semplice per rivedervi con calma";
  }
}

export function renderOverallStrategyIt(
  goal: BalanceGoalCode,
  adaptedFromDailyQuestion: boolean,
  adaptedFromTodaysDailyQuestion = false,
): string {
  switch (goal) {
    case "MAINTAIN_RELATIONSHIPS":
      return "Abbiamo selezionato attività condivise semplici per coltivare con calma i rapporti con le persone che conosci già. Gli inviti sono facoltativi e nulla viene inviato senza la tua conferma.";
    case "EXPAND_SOCIAL_CIRCLE":
      return "Abbiamo scelto attività ed eventi accoglienti nel quartiere per incontrare nuove persone in modo naturale, partendo dai tuoi interessi e senza alcuna pressione né garanzie sui singoli partecipanti.";
    case "GENTLE_NOVELTY":
      return adaptedFromTodaysDailyQuestion
        ? "Abbiamo unito una piccola novità in linea con la tua risposta di oggi ad attività vicine ai tuoi interessi abituali."
        : adaptedFromDailyQuestion
          ? "Abbiamo unito una piccola novità in linea con una tua risposta recente ad attività vicine ai tuoi interessi abituali."
          : "Abbiamo affiancato una piccola novità compatibile con i tuoi gusti ad attività familiari e rilassate.";
    case "GROUP_HARMONY":
      return "Ecco una proposta equilibrata da preparare con i tuoi vicini. Nessun evento o invito viene creato prima della tua conferma.";
    case "COMFORT_AND_FAMILIARITY":
      return "Abbiamo scelto proposte familiari, tranquille e vicine alle tue abitudini, così puoi decidere in piena libertà.";
    case "COLD_START_WELCOMING":
      return "Ecco alcune prime proposte semplici e accoglienti nel quartiere per iniziare con calma e senza impegno.";
  }
}

export function renderEmptyStrategyIt(reasonCode: EmptyReasonCode): string {
  switch (reasonCode) {
    case "NO_UPCOMING_EVENTS":
      return "Al momento non ci sono eventi compatibili con questi filtri. Puoi allargare il quartiere oppure creare un nuovo incontro nella sezione Eventi.";
    case "NO_CONSENTED_NEIGHBORS":
      return "Per preparare un incontro di gruppo servono persone già collegate con te. Puoi partecipare a un evento pubblico del quartiere o gestire i tuoi contatti nella sezione Connessioni.";
    case "NO_COMPATIBLE_TIME_SLOTS":
      return "Non abbiamo trovato una fascia oraria compatibile con i vincoli scelti. Puoi rendere flessibile il giorno preferito e riprovare.";
    case "CONSTRAINTS_TOO_NARROW":
      return "I filtri attuali sono molto stretti e non hanno restituito proposte compatibili. Puoi modificare un filtro e riprovare con calma.";
  }
}
