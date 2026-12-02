import { z } from "zod";

export const INTEREST_TAGS = [
  "lettura",
  "passeggiate",
  "cultura_musei",
  "cucina_conviviale",
  "giochi_carte",
  "giardinaggio",
  "laboratorio_creativo",
  "cinema_teatro",
  "musica",
  "ginnastica_dolce",
  "caffe_chiacchiere",
  "fotografia",
] as const;

export const InterestTagSchema = z.enum(INTEREST_TAGS);
export type InterestTag = z.infer<typeof InterestTagSchema>;

export const INTEREST_TAG_LABELS_IT: Record<InterestTag, string> = {
  lettura: "Lettura",
  passeggiate: "Passeggiate",
  cultura_musei: "Cultura e musei",
  cucina_conviviale: "Cucina conviviale",
  giochi_carte: "Giochi di carte e da tavolo",
  giardinaggio: "Giardinaggio",
  laboratorio_creativo: "Laboratori creativi",
  cinema_teatro: "Cinema e teatro",
  musica: "Musica",
  ginnastica_dolce: "Ginnastica dolce",
  caffe_chiacchiere: "Caffè e chiacchiere",
  fotografia: "Fotografia",
};

export const NEIGHBORHOODS = [
  "porta_venezia",
  "citta_studi",
  "brera",
  "isola",
  "navigli",
  "porta_romana",
] as const;

export const NeighborhoodSchema = z.enum(NEIGHBORHOODS);
export type Neighborhood = z.infer<typeof NeighborhoodSchema>;

export const NEIGHBORHOOD_LABELS_IT: Record<Neighborhood, string> = {
  porta_venezia: "Porta Venezia",
  citta_studi: "Città Studi",
  brera: "Brera",
  isola: "Isola",
  navigli: "Navigli",
  porta_romana: "Porta Romana",
};

export const NEIGHBORHOOD_ADJACENCY: Record<Neighborhood, readonly Neighborhood[]> = {
  porta_venezia: ["citta_studi", "brera", "porta_romana"],
  citta_studi: ["porta_venezia", "porta_romana"],
  brera: ["porta_venezia", "isola", "navigli"],
  isola: ["brera", "porta_venezia"],
  navigli: ["brera", "porta_romana"],
  porta_romana: ["porta_venezia", "citta_studi", "navigli"],
};

export const PublicLatitudeSchema = z.number().min(-90).max(90);
export const PublicLongitudeSchema = z.number().min(-180).max(180);

export const PUBLIC_VENUE_IDS = [
  "venue_pv_montanelli",
  "venue_pv_melzo",
  "venue_pv_biblioteca",
  "venue_cs_leonardo",
  "venue_cs_valvassori",
  "venue_br_orto",
  "venue_br_braidense",
  "venue_is_bam",
  "venue_is_memoria",
  "venue_nv_darsena",
  "venue_nv_baden",
  "venue_pr_guastalla",
  "venue_pr_medaglie",
] as const;

export const PublicVenueIdSchema = z.enum(PUBLIC_VENUE_IDS);
export type PublicVenueId = z.infer<typeof PublicVenueIdSchema>;

export const PublicVenuePresetSchema = z
  .object({
    id: PublicVenueIdSchema,
    neighborhood: NeighborhoodSchema,
    venueName: z.string().min(3).max(120),
    locationLabel: z.string().min(3).max(140),
    publicLatitude: PublicLatitudeSchema,
    publicLongitude: PublicLongitudeSchema,
  })
  .strict();
export type PublicVenuePreset = z.infer<typeof PublicVenuePresetSchema>;

export const PUBLIC_NEIGHBORHOOD_MAP_CENTERS: Record<
  Neighborhood,
  { centerLat: number; centerLng: number; zoom: number }
> = {
  porta_venezia: { centerLat: 45.4748, centerLng: 9.2054, zoom: 14 },
  citta_studi: { centerLat: 45.4781, centerLng: 9.2275, zoom: 14 },
  brera: { centerLat: 45.4722, centerLng: 9.1879, zoom: 14 },
  isola: { centerLat: 45.4883, centerLng: 9.1897, zoom: 14 },
  navigli: { centerLat: 45.4519, centerLng: 9.1774, zoom: 14 },
  porta_romana: { centerLat: 45.4515, centerLng: 9.2023, zoom: 14 },
};

export const DEFAULT_CITY_MAP_CENTER = {
  centerLat: 45.4722,
  centerLng: 9.2023,
  zoom: 13,
} as const;

/**
 * Preset public civic, park, and community venues only.
 * Private residential addresses are strictly prohibited in Vicini.
 */
export const PUBLIC_VENUE_PRESETS: readonly PublicVenuePreset[] = [
  {
    id: "venue_pv_montanelli",
    neighborhood: "porta_venezia",
    venueName: "Giardini Pubblici Indro Montanelli",
    locationLabel: "Giardini Indro Montanelli — Ingresso Porta Venezia",
    publicLatitude: 45.4742,
    publicLongitude: 9.2008,
  },
  {
    id: "venue_pv_melzo",
    neighborhood: "porta_venezia",
    venueName: "Centro Civico Via Melzo",
    locationLabel: "Centro Civico Via Melzo — Sala Incontri",
    publicLatitude: 45.473,
    publicLongitude: 9.2091,
  },
  {
    id: "venue_pv_biblioteca",
    neighborhood: "porta_venezia",
    venueName: "Biblioteca Venezia",
    locationLabel: "Biblioteca Venezia — Sala Lettura",
    publicLatitude: 45.4754,
    publicLongitude: 9.2072,
  },
  {
    id: "venue_cs_leonardo",
    neighborhood: "citta_studi",
    venueName: "Parco Leonardo da Vinci",
    locationLabel: "Parco Leonardo da Vinci — Panchine viale centrale",
    publicLatitude: 45.4785,
    publicLongitude: 9.2271,
  },
  {
    id: "venue_cs_valvassori",
    neighborhood: "citta_studi",
    venueName: "Centro Culturale Valvassori Peroni",
    locationLabel: "Centro Culturale Valvassori Peroni — Spazio Laboratori",
    publicLatitude: 45.4796,
    publicLongitude: 9.2361,
  },
  {
    id: "venue_br_orto",
    neighborhood: "brera",
    venueName: "Orto Botanico di Brera",
    locationLabel: "Orto Botanico di Brera — Ingresso Via Brera",
    publicLatitude: 45.4721,
    publicLongitude: 9.1885,
  },
  {
    id: "venue_br_braidense",
    neighborhood: "brera",
    venueName: "Piazzetta Brera / Biblioteca Braidense",
    locationLabel: "Piazzetta Brera — Cortile d'Onore",
    publicLatitude: 45.4719,
    publicLongitude: 9.1878,
  },
  {
    id: "venue_is_bam",
    neighborhood: "isola",
    venueName: "Biblioteca degli Alberi (BAM)",
    locationLabel: "Biblioteca degli Alberi — Percorso circolare",
    publicLatitude: 45.4846,
    publicLongitude: 9.1904,
  },
  {
    id: "venue_is_memoria",
    neighborhood: "isola",
    venueName: "Casa della Memoria",
    locationLabel: "Casa della Memoria — Spazio Incontri",
    publicLatitude: 45.4876,
    publicLongitude: 9.1909,
  },
  {
    id: "venue_nv_darsena",
    neighborhood: "navigli",
    venueName: "Darsena — Passeggiata Alzaia Naviglio Grande",
    locationLabel: "Darsena — Ingresso pedonale Alzaia Naviglio Grande",
    publicLatitude: 45.4526,
    publicLongitude: 9.1783,
  },
  {
    id: "venue_nv_baden",
    neighborhood: "navigli",
    venueName: "Parco Baden-Powell",
    locationLabel: "Parco Baden-Powell — Area panchine",
    publicLatitude: 45.4501,
    publicLongitude: 9.1712,
  },
  {
    id: "venue_pr_guastalla",
    neighborhood: "porta_romana",
    venueName: "Giardino della Guastalla",
    locationLabel: "Giardino della Guastalla — Ingresso Via Francesco Sforza",
    publicLatitude: 45.4601,
    publicLongitude: 9.1973,
  },
  {
    id: "venue_pr_medaglie",
    neighborhood: "porta_romana",
    venueName: "Centro di Aggregazione Porta Romana",
    locationLabel: "Piazza Medaglie d'Oro — Centro di Aggregazione",
    publicLatitude: 45.4518,
    publicLongitude: 9.2025,
  },
] as const;

export const PUBLIC_VENUE_BY_ID: ReadonlyMap<PublicVenueId, PublicVenuePreset> =
  new Map(PUBLIC_VENUE_PRESETS.map((venue) => [venue.id, venue]));

/**
 * Resolves an authorized public civic/community venue server-side by canonical `venueId`.
 * Returns `undefined` for unknown or unauthorized venue identifiers.
 */
export function getPublicVenueById(
  venueId: string,
): PublicVenuePreset | undefined {
  const parsed = PublicVenueIdSchema.safeParse(venueId);
  return parsed.success ? PUBLIC_VENUE_BY_ID.get(parsed.data) : undefined;
}

export const ACCESSIBILITY_TAGS = [
  "senza_barriere",
  "posti_a_sedere",
  "ritmo_calmo",
  "ambiente_silenzioso",
  "vicino_mezzi",
  "piccolo_gruppo",
] as const;

export const AccessibilityTagSchema = z.enum(ACCESSIBILITY_TAGS);
export type AccessibilityTag = z.infer<typeof AccessibilityTagSchema>;

export const ACCESSIBILITY_TAG_LABELS_IT: Record<AccessibilityTag, string> = {
  senza_barriere: "Senza barriere architettoniche",
  posti_a_sedere: "Posti a sedere garantiti",
  ritmo_calmo: "Ritmo calmo",
  ambiente_silenzioso: "Ambiente tranquillo",
  vicino_mezzi: "Vicino ai mezzi pubblici",
  piccolo_gruppo: "Piccolo gruppo accogliente",
};

export const DAY_GROUPS = ["weekday", "weekend"] as const;
export const DayGroupSchema = z.enum(DAY_GROUPS);
export type DayGroup = z.infer<typeof DayGroupSchema>;

export const TIME_SLOTS = ["morning", "afternoon", "evening"] as const;
export const TimeSlotSchema = z.enum(TIME_SLOTS);
export type TimeSlot = z.infer<typeof TimeSlotSchema>;

export const TIME_WINDOW_CODES = [
  "weekday_morning",
  "weekday_afternoon",
  "weekday_evening",
  "weekend_morning",
  "weekend_afternoon",
  "weekend_evening",
] as const;

export const TimeWindowCodeSchema = z.enum(TIME_WINDOW_CODES);
export type TimeWindowCode = z.infer<typeof TimeWindowCodeSchema>;

export const TIME_WINDOW_LABELS_IT: Record<TimeWindowCode, string> = {
  weekday_morning: "Mattina (giorni feriali)",
  weekday_afternoon: "Pomeriggio (giorni feriali)",
  weekday_evening: "Sera (giorni feriali)",
  weekend_morning: "Mattina (fine settimana)",
  weekend_afternoon: "Pomeriggio (fine settimana)",
  weekend_evening: "Sera (fine settimana)",
};

export const AGE_RANGES = ["60-69", "70-79", "80+"] as const;
export const AgeRangeSchema = z.enum(AGE_RANGES);
export type AgeRange = z.infer<typeof AgeRangeSchema>;

export const NOVELTY_PREFERENCES = [
  "familiar",
  "balanced",
  "exploratory",
] as const;
export const NoveltyPreferenceSchema = z.enum(NOVELTY_PREFERENCES);
export type NoveltyPreference = z.infer<typeof NoveltyPreferenceSchema>;

export const SOCIAL_ACTIVITY_PACES = ["low", "moderate", "active"] as const;
export const SocialActivityPaceSchema = z.enum(SOCIAL_ACTIVITY_PACES);
export type SocialActivityPace = z.infer<typeof SocialActivityPaceSchema>;

export const USER_ROLES = ["senior", "caregiver"] as const;
export const UserRoleSchema = z.enum(USER_ROLES);
export type UserRole = z.infer<typeof UserRoleSchema>;

export const ZONE_PROXIMITIES = [
  "same_zone",
  "adjacent_zone",
  "other_zone",
] as const;
export const ZoneProximitySchema = z.enum(ZONE_PROXIMITIES);
export type ZoneProximity = z.infer<typeof ZoneProximitySchema>;

export const IsoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Formato data non valido (atteso YYYY-MM-DD)");
export type IsoDate = z.infer<typeof IsoDateSchema>;

export const IsoTimestampSchema = z.iso.datetime({ offset: true });
export type IsoTimestamp = z.infer<typeof IsoTimestampSchema>;
