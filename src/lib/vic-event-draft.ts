import {
  CreateEventRequestSchema,
  getPublicVenueById,
  PUBLIC_VENUE_PRESETS,
  type AccessibilityTag,
  type ConnectionSummaryDTO,
  type CreateEventRequest,
  type InterestTag,
  type Neighborhood,
  type PublicVenueId,
  type PublicVenuePreset,
} from "@/contracts";

export const ROME_TIMEZONE = "Europe/Rome";

export interface VicEventDraftState {
  title: string | null;
  categoryTag: InterestTag;
  dateStr: string | null; // YYYY-MM-DD in Europe/Rome
  startTime: string | null; // HH:MM in Europe/Rome
  durationMinutes: number;
  venueId: PublicVenueId | null;
  maxParticipants: number;
  accessibilityTags: AccessibilityTag[];
  inviteConnectionIds: string[];
  wantsFriends: boolean;
  status: "collecting" | "ready_to_confirm" | "created";
  createdEventId?: string;
}

export type DraftMissingField = "title" | "dateStr" | "startTime" | "venueId";

export interface DraftExtractionResult {
  title?: string;
  categoryTag?: InterestTag;
  dateStr?: string;
  startTime?: string;
  durationMinutes?: number;
  venueId?: PublicVenueId;
  maxParticipants?: number;
  inviteConnectionIds?: string[];
  wantsFriends?: boolean;
  rejectedPrivateVenue?: boolean;
  hasAnyField: boolean;
}

export interface RomeDateParts {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
  weekday: number; // 0=Sun..6=Sat
  hour: number;
  minute: number;
  dateStr: string;
}

const WEEKDAY_EN_MAP: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

const ITALIAN_WEEKDAYS: { pattern: RegExp; weekday: number }[] = [
  { pattern: /\bdomenica\b/iu, weekday: 0 },
  { pattern: /\bluned[ìi]\b/iu, weekday: 1 },
  { pattern: /\bmarted[ìi]\b/iu, weekday: 2 },
  { pattern: /\bmercoled[ìi]\b/iu, weekday: 3 },
  { pattern: /\bgioved[ìi]\b/iu, weekday: 4 },
  { pattern: /\bvenerd[ìi]\b/iu, weekday: 5 },
  { pattern: /\bsabato\b/iu, weekday: 6 },
];

const ITALIAN_MONTHS: Record<string, number> = {
  gennaio: 1,
  febbraio: 2,
  marzo: 3,
  aprile: 4,
  maggio: 5,
  giugno: 6,
  luglio: 7,
  agosto: 8,
  settembre: 9,
  ottobre: 10,
  novembre: 11,
  dicembre: 12,
};

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function getRomeDateParts(now: Date = new Date()): RomeDateParts {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: ROME_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);

  const year = Number(parts.find((p) => p.type === "year")?.value ?? "2026");
  const month = Number(parts.find((p) => p.type === "month")?.value ?? "1");
  const day = Number(parts.find((p) => p.type === "day")?.value ?? "1");
  const wdRaw = parts.find((p) => p.type === "weekday")?.value ?? "Mon";
  const hourRaw = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  const hour = hourRaw === 24 ? 0 : hourRaw;
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? "0");

  return {
    year,
    month,
    day,
    weekday: WEEKDAY_EN_MAP[wdRaw] ?? 1,
    hour,
    minute,
    dateStr: `${year}-${pad2(month)}-${pad2(day)}`,
  };
}

export function addDaysToDateStr(dateStr: string, days: number): string {
  const [yStr, mStr, dStr] = dateStr.split("-");
  const utc = new Date(
    Date.UTC(Number(yStr), Number(mStr) - 1, Number(dStr) + days, 12, 0, 0),
  );
  return `${utc.getUTCFullYear()}-${pad2(utc.getUTCMonth() + 1)}-${pad2(
    utc.getUTCDate(),
  )}`;
}

/**
 * Converts a local wall-clock date/time in `Europe/Rome` into an exact UTC ISO string,
 * handling CET (+01:00) and CEST (+02:00) transitions without relying on host TZ.
 */
export function romeLocalToIso(dateStr: string, timeStr: string): string {
  const [yStr, mStr, dStr] = dateStr.split("-");
  const [hStr, minStr] = timeStr.split(":");
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);
  const hour = Number(hStr);
  const minute = Number(minStr);

  if (
    Number.isNaN(year) ||
    Number.isNaN(month) ||
    Number.isNaN(day) ||
    Number.isNaN(hour) ||
    Number.isNaN(minute)
  ) {
    return "";
  }

  const desiredUtc = Date.UTC(year, month - 1, day, hour, minute, 0);
  let guess = desiredUtc;

  for (let i = 0; i < 2; i += 1) {
    const obs = getRomeDateParts(new Date(guess));
    const obsUtc = Date.UTC(
      obs.year,
      obs.month - 1,
      obs.day,
      obs.hour,
      obs.minute,
      0,
    );
    const diff = obsUtc - desiredUtc;
    if (diff === 0) break;
    guess -= diff;
  }

  return new Date(guess).toISOString();
}

export function addMinutesToIso(iso: string, minutes: number): string {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return "";
  return new Date(ms + minutes * 60_000).toISOString();
}

export function formatDraftDateIt(dateStr: string): string {
  const iso = romeLocalToIso(dateStr, "12:00");
  if (!iso) return dateStr;
  return new Intl.DateTimeFormat("it-IT", {
    timeZone: ROME_TIMEZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date(iso));
}

export function formatEndTimeFromDuration(
  dateStr: string,
  startTime: string,
  durationMinutes: number,
): string {
  const startIso = romeLocalToIso(dateStr, startTime);
  if (!startIso) return "";
  const endIso = addMinutesToIso(startIso, durationMinutes);
  return new Intl.DateTimeFormat("it-IT", {
    timeZone: ROME_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(endIso));
}

export function inferCategoryFromActivityText(text: string): InterestTag {
  const lower = text.toLowerCase();
  if (
    /\b(?:carte|burraco|briscola|scopa|scala\s*40|scacchi|dama|tombola|gioco|giochi)\b/iu.test(
      lower,
    )
  ) {
    return "giochi_carte";
  }
  if (
    /\b(?:pranzo|cena|merenda|cucina|cucinare|dolci|torta|aperitivo|spuntino)\b/iu.test(
      lower,
    )
  ) {
    return "cucina_conviviale";
  }
  if (
    /\b(?:caff[èe]|t[èe]|tisana|colazione|chiacchiere|cioccolata)\b/iu.test(lower)
  ) {
    return "caffe_chiacchiere";
  }
  if (/\b(?:passeggiat[ae]|camminat[ae]|camminare|passeggiare|parco)\b/iu.test(lower)) {
    return "passeggiate";
  }
  if (/\b(?:lettura|libri|libro|leggere|poesia|racconti|biblioteca)\b/iu.test(lower)) {
    return "lettura";
  }
  if (/\b(?:giardinaggio|orto|piante|fiori|potatura)\b/iu.test(lower)) {
    return "giardinaggio";
  }
  if (
    /\b(?:pittura|dipingere|ceramica|laboratorio|disegno|acquerello|maglia|uncinetto|cucito)\b/iu.test(
      lower,
    )
  ) {
    return "laboratorio_creativo";
  }
  if (/\b(?:cinema|film|teatro|spettacolo|commedia)\b/iu.test(lower)) {
    return "cinema_teatro";
  }
  if (/\b(?:musica|concerto|coro|canto|cantare|ballo)\b/iu.test(lower)) {
    return "musica";
  }
  if (/\b(?:ginnastica|yoga|stretching|tai\s*chi|movimento|bowling)\b/iu.test(lower)) {
    return "ginnastica_dolce";
  }
  if (/\b(?:fotografia|foto|fotografare)\b/iu.test(lower)) {
    return "fotografia";
  }
  if (/\b(?:museo|musei|mostra|visita\s+guidata|cultura)\b/iu.test(lower)) {
    return "cultura_musei";
  }
  return "caffe_chiacchiere";
}

export function defaultAccessibilityForCategory(
  category: InterestTag,
): AccessibilityTag[] {
  if (category === "passeggiate" || category === "giardinaggio") {
    return ["senza_barriere", "ritmo_calmo"];
  }
  return ["senza_barriere", "posti_a_sedere"];
}

export function resolveItalianDate(
  text: string,
  now: Date = new Date(),
): string | undefined {
  const lower = text.toLowerCase();
  const today = getRomeDateParts(now);

  if (/\bdopodomani\b/iu.test(lower)) {
    return addDaysToDateStr(today.dateStr, 2);
  }
  if (/\bdomani\b/iu.test(lower)) {
    return addDaysToDateStr(today.dateStr, 1);
  }
  if (/\b(?:oggi|stasera|questo\s+pomeriggio|stamattina)\b/iu.test(lower)) {
    return today.dateStr;
  }

  // ISO date YYYY-MM-DD
  const isoMatch = lower.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
  }

  // Explicit Italian day + month name, e.g. "il 12 dicembre" or "5 gennaio"
  const monthNames = Object.keys(ITALIAN_MONTHS).join("|");
  const namedDateMatch = lower.match(
    new RegExp(`\\b(\\d{1,2})\\s+(${monthNames})(?:\\s+(20\\d{2}))?\\b`, "iu"),
  );
  if (namedDateMatch) {
    const day = Number(namedDateMatch[1]);
    const month = ITALIAN_MONTHS[namedDateMatch[2]!.toLowerCase()] ?? 0;
    let year = namedDateMatch[3] ? Number(namedDateMatch[3]) : today.year;
    if (day >= 1 && day <= 31 && month >= 1 && month <= 12) {
      const candidate = `${year}-${pad2(month)}-${pad2(day)}`;
      if (!namedDateMatch[3] && candidate < today.dateStr) {
        year += 1;
      }
      return `${year}-${pad2(month)}-${pad2(day)}`;
    }
  }

  // Explicit DD/MM(/YYYY)
  const slashMatch = lower.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(20\d{2}))?\b/);
  if (slashMatch) {
    const day = Number(slashMatch[1]);
    const month = Number(slashMatch[2]);
    let year = slashMatch[3] ? Number(slashMatch[3]) : today.year;
    if (day >= 1 && day <= 31 && month >= 1 && month <= 12) {
      const candidate = `${year}-${pad2(month)}-${pad2(day)}`;
      if (!slashMatch[3] && candidate < today.dateStr) {
        year += 1;
      }
      return `${year}-${pad2(month)}-${pad2(day)}`;
    }
  }

  // Italian weekday ("domenica", "sabato prossimo", "lunedì")
  for (const { pattern, weekday } of ITALIAN_WEEKDAYS) {
    if (pattern.test(lower)) {
      let diff = (weekday - today.weekday + 7) % 7;
      if (diff === 0) {
        // Always pick next week's occurrence when naming today's weekday without "oggi"
        diff = 7;
      }
      return addDaysToDateStr(today.dateStr, diff);
    }
  }

  return undefined;
}

export function resolveItalianTime(text: string): string | undefined {
  const lower = text.toLowerCase();

  if (/\bmezzogiorno\b/iu.test(lower)) {
    return "12:00";
  }

  // "alle 15 e mezza" / "alle 4 e mezzo"
  const halfMatch = lower.match(
    /\b(?:alle|ore|verso\s+le|per\s+le)\s+(\d{1,2})\s+e\s+mezz[ao]\b/iu,
  );
  if (halfMatch) {
    let hour = Number(halfMatch[1]);
    if (
      hour >= 1 &&
      hour <= 7 &&
      /\b(?:pomeriggio|sera)\b/iu.test(lower)
    ) {
      hour += 12;
    }
    if (hour >= 0 && hour <= 23) {
      return `${pad2(hour)}:30`;
    }
  }

  // "alle 15 e un quarto"
  const quarterMatch = lower.match(
    /\b(?:alle|ore|verso\s+le|per\s+le)\s+(\d{1,2})\s+e\s+(?:un\s+)?quarto\b/iu,
  );
  if (quarterMatch) {
    let hour = Number(quarterMatch[1]);
    if (
      hour >= 1 &&
      hour <= 7 &&
      /\b(?:pomeriggio|sera)\b/iu.test(lower)
    ) {
      hour += 12;
    }
    if (hour >= 0 && hour <= 23) {
      return `${pad2(hour)}:15`;
    }
  }

  // Explicit "alle 15", "alle 16:30", "ore 10.30", "verso le 16"
  const explicitMatch = lower.match(
    /\b(?:alle|ore|verso\s+le|per\s+le)\s+(\d{1,2})(?:[:.](\d{2}))?\b/iu,
  );
  if (explicitMatch) {
    let hour = Number(explicitMatch[1]);
    const minute = explicitMatch[2] ? Number(explicitMatch[2]) : 0;
    if (
      hour >= 1 &&
      hour <= 7 &&
      /\b(?:pomeriggio|sera)\b/iu.test(lower)
    ) {
      hour += 12;
    }
    if (hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59) {
      return `${pad2(hour)}:${pad2(minute)}`;
    }
  }

  // Standalone HH:MM (e.g. "16:00" or "15:30")
  const colonMatch = lower.match(/\b(\d{1,2}):(\d{2})\b/);
  if (colonMatch) {
    const hour = Number(colonMatch[1]);
    const minute = Number(colonMatch[2]);
    if (hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59) {
      return `${pad2(hour)}:${pad2(minute)}`;
    }
  }

  return undefined;
}

export function resolveDurationMinutes(text: string): number | undefined {
  const lower = text.toLowerCase();
  if (/\b(?:un['’]?\s*ora\s+e\s+mezz[ao]|1\s*ora\s+e\s+mezz[ao]|90\s*minuti)\b/iu.test(lower)) {
    return 90;
  }
  if (/\b(?:due\s+ore\s+e\s+mezz[ao]|2\s*ore\s+e\s+mezz[ao]|150\s*minuti)\b/iu.test(lower)) {
    return 150;
  }
  if (/\b(?:mezz['’]?\s*ora|30\s*minuti)\b/iu.test(lower)) {
    return 30;
  }
  if (/\b(?:un['’]?\s*ora|1\s*ora|60\s*minuti)\b/iu.test(lower)) {
    return 60;
  }
  if (/\b(?:due\s+ore|2\s*ore|120\s*minuti)\b/iu.test(lower)) {
    return 120;
  }
  if (/\b(?:tre\s+ore|3\s*ore|180\s*minuti)\b/iu.test(lower)) {
    return 180;
  }
  return undefined;
}

export function resolveMaxParticipants(text: string): number | undefined {
  const lower = text.toLowerCase();
  const match = lower.match(
    /\b(?:massimo|max|fino\s+a|per|siamo\s+in|in)\s+(\d{1,2})\s*(?:persone|partecipanti|amici|posti|giocatori)\b/iu,
  );
  if (match) {
    const n = Number(match[1]);
    if (n >= 2 && n <= 50) return n;
  }
  return undefined;
}

const VENUE_KEYWORDS: { id: PublicVenueId; patterns: RegExp[] }[] = [
  {
    id: "venue_pv_montanelli",
    patterns: [/\bmontanelli\b/iu, /\bgiardini\s+pubblici\b/iu],
  },
  {
    id: "venue_pv_melzo",
    patterns: [/\bvia\s+melzo\b/iu, /\bcentro\s+civico\s+via\s+melzo\b/iu, /\bmelzo\b/iu],
  },
  {
    id: "venue_pv_biblioteca",
    patterns: [/\bbiblioteca\s+venezia\b/iu],
  },
  {
    id: "venue_cs_leonardo",
    patterns: [/\bparco\s+leonardo\b/iu, /\bleonardo\s+da\s+vinci\b/iu],
  },
  {
    id: "venue_cs_valvassori",
    patterns: [/\bvalvassori\b/iu, /\bcentro\s+culturale\b/iu],
  },
  {
    id: "venue_br_orto",
    patterns: [/\borto\s+botanico\b/iu],
  },
  {
    id: "venue_br_braidense",
    patterns: [/\bbraidense\b/iu, /\bpiazzetta\s+brera\b/iu],
  },
  {
    id: "venue_is_bam",
    patterns: [/\bbiblioteca\s+degli\s+alberi\b/iu, /\bbam\b/iu],
  },
  {
    id: "venue_is_memoria",
    patterns: [/\bcasa\s+della\s+memoria\b/iu],
  },
  {
    id: "venue_nv_darsena",
    patterns: [/\bdarsena\b/iu, /\balzaia\b/iu, /\bnaviglio\s+grande\b/iu],
  },
  {
    id: "venue_nv_baden",
    patterns: [/\bbaden[\s-]*powell\b/iu],
  },
  {
    id: "venue_pr_guastalla",
    patterns: [/\bguastalla\b/iu],
  },
  {
    id: "venue_pr_medaglie",
    patterns: [/\bmedaglie\s+d['’]?oro\b/iu, /\bcentro\s+di\s+aggregazione\b/iu],
  },
];

export function resolvePublicVenue(text: string): {
  venueId?: PublicVenueId;
  rejectedPrivateVenue: boolean;
} {
  const lower = text.toLowerCase();
  for (const preset of PUBLIC_VENUE_PRESETS) {
    if (lower.includes(preset.venueName.toLowerCase())) {
      return { venueId: preset.id, rejectedPrivateVenue: false };
    }
  }
  for (const entry of VENUE_KEYWORDS) {
    if (entry.patterns.some((re) => re.test(lower))) {
      return { venueId: entry.id, rejectedPrivateVenue: false };
    }
  }
  const mentionsPrivateHome =
    /\b(?:a\s+casa\s+mia|in\s+casa\s+mia|da\s+me\s+a\s+casa|nel\s+mio\s+appartamento|indirizzo\s+di\s+casa)\b/iu.test(
      lower,
    );
  return { rejectedPrivateVenue: mentionsPrivateHome };
}

function capitalizeFirst(str: string): string {
  const trimmed = str.trim();
  if (!trimmed) return "";
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

/**
 * Extracts a clean Italian event title faithfully preserving the user's chosen activity
 * (e.g. "Organizza una partita a carte domani alle 15." -> "Partita a carte").
 */
export function extractActivityTitle(text: string): string | undefined {
  let cleaned = text.trim();

  // Strip leading intent verbs and articles (longest suffixes/articles first so "creare"/"una" match completely)
  cleaned = cleaned.replace(
    /^(?:ciao\s+vic[,.!\s]*)?(?:vorrei|voglio|puoi|potresti|mi\s+piacerebbe|possiamo|facciamo|aiutami\s+a)?\s*(?:(?:organizz(?:are|iamo|a|o)|cre(?:are|iamo|a|o)|prepar(?:are|iamo|a|o)|pianific(?:are|iamo|a|o)|fiss(?:are|iamo|a|o)|impost(?:are|iamo|a|o))\b)?\s*(?:(?:una|uno|un|il|la|lo|del|della)\b|un['’])?\s*/iu,
    "",
  );

  // Strip trailing temporal / participant / venue modifiers without mangling core subject
  cleaned = cleaned.replace(
    /\b(?:domani|dopodomani|oggi|stasera|stamattina|questo\s+pomeriggio|luned[ìi]|marted[ìi]|mercoled[ìi]|gioved[ìi]|venerd[ìi]|sabato|domenica)(?:\s+(?:prossim[oa]|mattina|pomeriggio|sera))?\b.*/iu,
    "",
  );
  cleaned = cleaned.replace(
    /\b(?:alle|ore|verso\s+le|per\s+le)\s+\d{1,2}(?:[:.]\d{2})?(?:\s+e\s+(?:mezz[ao]|(?:un\s+)?quarto))?.*$/iu,
    "",
  );
  cleaned = cleaned.replace(
    /\b(?:presso|al\s+centro|alla\s+biblioteca|ai\s+giardini|al\s+parco\s+leonardo|all['’]orto|alla\s+darsena|a\s+casa\s+mia)\b.*$/iu,
    "",
  );
  cleaned = cleaned.replace(
    /\b(?:per|massimo|max|fino\s+a)\s+\d{1,2}\s*(?:persone|partecipanti|amici|posti).*$/iu,
    "",
  );
  cleaned = cleaned.replace(
    /\b(?:con\s+i\s+miei\s+(?:amici|vicini)|con\s+le\s+mie\s+conoscenze|con\s+gli\s+amici)\b/iu,
    (match) => (/\b(?:pranzo|cena|merenda|caff[èe])\b/iu.test(cleaned) ? "con gli amici" : match.replace(/.*/, "")),
  );

  cleaned = cleaned.replace(/[.,!?;:\s]+$/g, "").replace(/\s{2,}/g, " ").trim();

  // Reject generic placeholders so we don't turn "qualcosa per me" into a fake title
  if (
    !cleaned ||
    /^(?:qualcosa(?:\s+per\s+me)?|un['’]?\s*attivit[àa](?:\s+per\s+me)?|attivit[àa](?:\s+per\s+me)?|evento|un\s+evento|incontro|un\s+incontro|nuovo\s+evento|nuova\s+attivit[àa]|per\s+me)$/iu.test(
      cleaned,
    )
  ) {
    return undefined;
  }

  if (/^(?:giocare\s+a\s+)?bowling$/iu.test(cleaned)) return "Partita a bowling";

  // Ensure schema minimum length (4 chars) while staying faithful
  if (cleaned.length < 4) {
    return capitalizeFirst(`Incontro: ${cleaned}`);
  }
  return capitalizeFirst(cleaned).slice(0, 100);
}

/**
 * Distinguishes explicit user-directed event creation (Workflow B) from generic
 * recommendation / LLM Organizer requests (Workflow A).
 */
export function isExplicitEventCreationRequest(text: string): boolean {
  const lower = text.trim().toLowerCase();
  if (!lower) return false;

  // A named activity can be the answer to Vic’s invitation to organize an event.
  if (/^(?:(?:vorrei|voglio)\s+|mi\s+piacerebbe\s+)?giocare\s+a\s+bowling\b(?:[.!]?|\s+[^?]*)$/iu.test(lower)) {
    return true;
  }

  // Generic recommendation starters & phrasing always belong to Workflow A (LLM Organizer)
  if (
    /\b(?:organizz(?:a|ami)|trova|cerca|proponi|consiglia)\s+(?:qualcosa|un['’]?\s*attivit[àa]|degli\s+eventi|degli\s+incontri)\s*(?:per\s+me|vicin[aeoi]\s+a\s+me|con\s+i\s+miei\s+(?:amici|vicini)|di\s+gruppo)?[.!?]*$/iu.test(
      lower,
    )
  ) {
    return false;
  }

  // Questions asking "come si crea un evento" are app_help, not event creation
  if (/\b(?:come\s+(?:si\s+)?crea|come\s+creo|dove\s+creo)\b/iu.test(lower)) {
    return false;
  }

  const hasCreateVerb =
    /\b(?:cre(?:a|are|iamo|o)|fiss(?:a|are|iamo|o)|impost(?:a|are|iamo|o)|pubblic(?:a|are|hiamo|o))\b/iu.test(
      lower,
    );
  const hasOrganizeVerb =
    /\b(?:organizz(?:a|are|iamo|o)|prepar(?:a|are|iamo|o)|pianific(?:a|are|iamo|o)|facciamo)\b/iu.test(
      lower,
    );

  const hasSpecificActivity =
    /\b(?:partita\s+(?:a|di)\s+carte|carte|burraco|briscola|scopa|scacchi|tombola|bowling|pranzo|cena|merenda|colazione|aperitivo|caff[èe]|t[èe]|passeggiat[ae]|camminat[ae]|torneo|serata|pomeriggio\s+di|circolo\s+di\s+lettura|gruppo\s+di\s+lettura|lettura|laboratorio|pittura|ceramica|giardinaggio|ginnastica|cinema|teatro|concerto|musica|mostra|museo|visita)\b/iu.test(
      lower,
    );

  const hasSpecificDateOrTime = Boolean(
    resolveItalianDate(lower) || resolveItalianTime(lower),
  );

  // Explicit "crea/creare ..." (e.g. "Vorrei creare un pranzo con i miei amici domenica.", "Crea un evento")
  if (
    hasCreateVerb &&
    (hasSpecificActivity ||
      hasSpecificDateOrTime ||
      /\b(?:evento|incontro|attivit[àa])\b/iu.test(lower))
  ) {
    return true;
  }

  // "Organizza una partita a carte domani alle 15." / "Organizziamo un caffè domani"
  if (hasOrganizeVerb && hasSpecificActivity) {
    return true;
  }

  // "Organizza un incontro domani alle 15" (explicit exact date+time chosen by user)
  if (
    hasOrganizeVerb &&
    hasSpecificDateOrTime &&
    !/\bqualcosa\b/iu.test(lower)
  ) {
    return true;
  }

  return false;
}

export function extractDraftUpdates(
  text: string,
  connections: ConnectionSummaryDTO[],
  options: {
    allowTitleExtraction: boolean;
    now?: Date;
  },
): DraftExtractionResult {
  const lower = text.toLowerCase();
  const now = options.now ?? new Date();

  const dateStr = resolveItalianDate(text, now);
  const startTime = resolveItalianTime(text);
  const durationMinutes = resolveDurationMinutes(text);
  const maxParticipants = resolveMaxParticipants(text);
  const { venueId, rejectedPrivateVenue } = resolvePublicVenue(text);

  const wantsFriends =
    /\b(?:con\s+i\s+miei\s+(?:amici|vicini)|con\s+gli\s+amici|con\s+le\s+mie\s+conoscenze|invit(?:a|iamo|are)\s+i\s+miei)\b/iu.test(
      lower,
    );

  const matchedConnectionIds: string[] = [];
  for (const conn of connections) {
    const firstName = conn.displayName.trim().split(/\s+/)[0]?.toLowerCase() ?? "";
    if (
      (firstName &&
        new RegExp(`(?:^|[^\\p{L}])${firstName}(?=$|[^\\p{L}])`, "iu").test(
          lower,
        )) ||
      lower.includes(conn.displayName.toLowerCase())
    ) {
      matchedConnectionIds.push(conn.otherUserId);
    }
  }

  let inviteConnectionIds: string[] | undefined;
  if (matchedConnectionIds.length > 0) {
    inviteConnectionIds = matchedConnectionIds;
  } else if (wantsFriends && connections.length > 0) {
    inviteConnectionIds = connections.map((c) => c.otherUserId);
  }

  // Only extract a title when starting a draft or when explicitly filling/changing the activity
  let title: string | undefined;
  let categoryTag: InterestTag | undefined;
  if (options.allowTitleExtraction) {
    const candidateTitle = extractActivityTitle(text);
    if (candidateTitle) {
      title = candidateTitle;
      categoryTag = inferCategoryFromActivityText(candidateTitle);
    }
  }

  const hasAnyField = Boolean(
    title ||
      dateStr ||
      startTime ||
      durationMinutes !== undefined ||
      venueId ||
      maxParticipants !== undefined ||
      inviteConnectionIds ||
      wantsFriends ||
      rejectedPrivateVenue,
  );

  return {
    ...(title ? { title } : {}),
    ...(categoryTag ? { categoryTag } : {}),
    ...(dateStr ? { dateStr } : {}),
    ...(startTime ? { startTime } : {}),
    ...(durationMinutes !== undefined ? { durationMinutes } : {}),
    ...(venueId ? { venueId } : {}),
    ...(maxParticipants !== undefined ? { maxParticipants } : {}),
    ...(inviteConnectionIds ? { inviteConnectionIds } : {}),
    ...(wantsFriends ? { wantsFriends } : {}),
    ...(rejectedPrivateVenue ? { rejectedPrivateVenue } : {}),
    hasAnyField,
  };
}

export function createDraftFromRequest(
  text: string,
  connections: ConnectionSummaryDTO[],
  now: Date = new Date(),
): { draft: VicEventDraftState; rejectedPrivateVenue: boolean } {
  const extracted = extractDraftUpdates(text, connections, {
    allowTitleExtraction: true,
    now,
  });
  const categoryTag =
    extracted.categoryTag ?? inferCategoryFromActivityText(text);

  const draft: VicEventDraftState = {
    title: extracted.title ?? null,
    categoryTag,
    dateStr: extracted.dateStr ?? null,
    startTime: extracted.startTime ?? null,
    durationMinutes: extracted.durationMinutes ?? 90,
    venueId: extracted.venueId ?? null,
    maxParticipants: extracted.maxParticipants ?? 6,
    accessibilityTags: defaultAccessibilityForCategory(categoryTag),
    inviteConnectionIds: extracted.inviteConnectionIds ?? [],
    wantsFriends: Boolean(extracted.wantsFriends),
    status: "collecting",
  };

  draft.status = getNextMissingDraftField(draft) ? "collecting" : "ready_to_confirm";
  return {
    draft,
    rejectedPrivateVenue: Boolean(extracted.rejectedPrivateVenue),
  };
}

export function applyDraftCorrection(
  current: VicEventDraftState,
  text: string,
  connections: ConnectionSummaryDTO[],
  now: Date = new Date(),
): {
  draft: VicEventDraftState;
  updated: boolean;
  rejectedPrivateVenue: boolean;
} {
  const missingBefore = getNextMissingDraftField(current);
  const extracted = extractDraftUpdates(text, connections, {
    allowTitleExtraction:
      missingBefore === "title" ||
      /\b(?:cambia\s+titolo|invece\s+facciamo|preferisco\s+(?:un|una))\b/iu.test(
        text,
      ),
    now,
  });

  if (!extracted.hasAnyField) {
    return { draft: current, updated: false, rejectedPrivateVenue: false };
  }

  const nextCategory = extracted.categoryTag ?? current.categoryTag;
  const next: VicEventDraftState = {
    ...current,
    title: extracted.title ?? current.title,
    categoryTag: nextCategory,
    dateStr: extracted.dateStr ?? current.dateStr,
    startTime: extracted.startTime ?? current.startTime,
    durationMinutes: extracted.durationMinutes ?? current.durationMinutes,
    venueId: extracted.venueId ?? current.venueId,
    maxParticipants: extracted.maxParticipants ?? current.maxParticipants,
    accessibilityTags: extracted.categoryTag
      ? defaultAccessibilityForCategory(nextCategory)
      : current.accessibilityTags,
    inviteConnectionIds:
      extracted.inviteConnectionIds ?? current.inviteConnectionIds,
    wantsFriends: extracted.wantsFriends ?? current.wantsFriends,
    status: "collecting",
  };

  next.status = getNextMissingDraftField(next) ? "collecting" : "ready_to_confirm";
  return {
    draft: next,
    updated: true,
    rejectedPrivateVenue: Boolean(extracted.rejectedPrivateVenue),
  };
}

export function getNextMissingDraftField(
  draft: VicEventDraftState,
): DraftMissingField | null {
  if (!draft.title || draft.title.trim().length < 4) return "title";
  if (!draft.dateStr) return "dateStr";
  if (!draft.startTime) return "startTime";
  if (!draft.venueId) return "venueId";
  return null;
}

export function getPrioritizedPublicVenues(
  preferredNeighborhood?: Neighborhood,
): PublicVenuePreset[] {
  if (!preferredNeighborhood) {
    return [...PUBLIC_VENUE_PRESETS];
  }
  const primary = PUBLIC_VENUE_PRESETS.filter(
    (v) => v.neighborhood === preferredNeighborhood,
  );
  const others = PUBLIC_VENUE_PRESETS.filter(
    (v) => v.neighborhood !== preferredNeighborhood,
  );
  return [...primary, ...others];
}

export function buildDraftAssistantReply(
  draft: VicEventDraftState,
  options: {
    rejectedPrivateVenue?: boolean;
    wasCorrection?: boolean;
  } = {},
): string {
  const venueNotice = options.rejectedPrivateVenue
    ? "Su Vicini gli incontri si tengono sempre in luoghi pubblici del quartiere. "
    : "";

  const missing = getNextMissingDraftField(draft);

  const summaryBits: string[] = [];
  if (draft.title) summaryBits.push(`"${draft.title}"`);
  if (draft.dateStr) summaryBits.push(formatDraftDateIt(draft.dateStr));
  if (draft.startTime) summaryBits.push(`alle ${draft.startTime}`);

  const ackPrefix = options.wasCorrection
    ? `Perfetto, ho aggiornato: ${summaryBits.join(", ")}. `
    : summaryBits.length > 0
      ? `Volentieri! Preparo ${summaryBits.join(", ")}. `
      : "Volentieri, prepariamo insieme il tuo evento. ";

  if (missing === "title") {
    return `${venueNotice}Che attività vorresti organizzare? (Per esempio: una partita a carte, un caffè o una passeggiata.)`;
  }
  if (missing === "dateStr") {
    return `${venueNotice}${ackPrefix}Per quale giorno vorresti organizzarlo?`;
  }
  if (missing === "startTime") {
    return `${venueNotice}${ackPrefix}A che ora preferisci iniziare?`;
  }
  if (missing === "venueId") {
    return `${venueNotice}${ackPrefix}In quale luogo pubblico preferisci incontrarvi?`;
  }

  const venue = draft.venueId ? getPublicVenueById(draft.venueId) : undefined;
  return `${venueNotice}Ecco il riepilogo del tuo evento${
    venue ? ` presso ${venue.venueName}` : ""
  }. Controlla i dettagli qui sotto e tocca "Crea evento" quando sei pronto, oppure dimmi cosa cambiare.`;
}

export function buildValidatedCreateEventPayload(
  draft: VicEventDraftState,
  now: Date = new Date(),
):
  | { ok: true; payload: CreateEventRequest }
  | { ok: false; errorIt: string } {
  const missing = getNextMissingDraftField(draft);
  if (missing || !draft.title || !draft.dateStr || !draft.startTime || !draft.venueId) {
    return {
      ok: false,
      errorIt: "Mancano ancora alcuni dettagli per creare l'evento.",
    };
  }

  const venue = getPublicVenueById(draft.venueId);
  if (!venue) {
    return {
      ok: false,
      errorIt: "Scegli un luogo pubblico autorizzato dall'elenco.",
    };
  }

  const startsAt = romeLocalToIso(draft.dateStr, draft.startTime);
  const endsAt = addMinutesToIso(startsAt, draft.durationMinutes);

  if (!startsAt || !endsAt) {
    return {
      ok: false,
      errorIt: "La data o l'orario scelti non sono validi.",
    };
  }

  if (Date.parse(startsAt) <= now.getTime()) {
    return {
      ok: false,
      errorIt: "Scegli una data e un orario futuri prima di creare l'evento.",
    };
  }

  const description = `Incontro organizzato su Vicini: ${draft.title.trim()} presso ${venue.venueName}.`;

  const parsed = CreateEventRequestSchema.safeParse({
    title: draft.title.trim(),
    description,
    categoryTag: draft.categoryTag,
    secondaryTags: [],
    venueId: draft.venueId,
    startsAt,
    endsAt,
    maxParticipants: draft.maxParticipants,
    accessibilityTags: draft.accessibilityTags,
    ...(draft.inviteConnectionIds.length > 0
      ? { inviteConnectionIds: draft.inviteConnectionIds }
      : {}),
  });

  if (!parsed.success) {
    return {
      ok: false,
      errorIt:
        parsed.error.issues[0]?.message ??
        "Controlla i dettagli dell'evento e riprova.",
    };
  }

  return { ok: true, payload: parsed.data };
}
