import type {
  AccessibilityTag,
  InterestTag,
  Neighborhood,
  NoveltyPreference,
  SocialActivityPace,
  TimeWindowCode,
} from "@/contracts";
import {
  ACCESSIBILITY_TAG_LABELS_IT,
  INTEREST_TAG_LABELS_IT,
  NEIGHBORHOOD_LABELS_IT,
  TIME_WINDOW_LABELS_IT,
} from "@/contracts";

export interface CategoryVisualTheme {
  bg: string;
  text: string;
  border: string;
  markerBg: string;
  markerBorder: string;
  shortLabelIt: string;
}

export const CATEGORY_THEMES: Record<InterestTag, CategoryVisualTheme> = {
  passeggiate: {
    bg: "bg-[#E6F6EC]",
    text: "text-[#14532D]",
    border: "border-[#A7E3BC]",
    markerBg: "#15803D",
    markerBorder: "#FFFFFF",
    shortLabelIt: "Natura",
  },
  giardinaggio: {
    bg: "bg-[#E6F6EC]",
    text: "text-[#14532D]",
    border: "border-[#A7E3BC]",
    markerBg: "#166534",
    markerBorder: "#FFFFFF",
    shortLabelIt: "Giardinaggio",
  },
  laboratorio_creativo: {
    bg: "bg-[#FFF3DC]",
    text: "text-[#7C2D12]",
    border: "border-[#F8D08A]",
    markerBg: "#C2410C",
    markerBorder: "#FFFFFF",
    shortLabelIt: "Arte",
  },
  lettura: {
    bg: "bg-[#EFEAFE]",
    text: "text-[#3B0764]",
    border: "border-[#CBB8FA]",
    markerBg: "#6D28D9",
    markerBorder: "#FFFFFF",
    shortLabelIt: "Lettura",
  },
  caffe_chiacchiere: {
    bg: "bg-[#FEECEB]",
    text: "text-[#7F1D1D]",
    border: "border-[#F8BABA]",
    markerBg: "#B91C1C",
    markerBorder: "#FFFFFF",
    shortLabelIt: "Caffè",
  },
  cucina_conviviale: {
    bg: "bg-[#FFF3DC]",
    text: "text-[#7C2D12]",
    border: "border-[#F8D08A]",
    markerBg: "#B45309",
    markerBorder: "#FFFFFF",
    shortLabelIt: "Cucina",
  },
  cultura_musei: {
    bg: "bg-[#E6F2FE]",
    text: "text-[#1E3A8A]",
    border: "border-[#A9D0FA]",
    markerBg: "#1D4ED8",
    markerBorder: "#FFFFFF",
    shortLabelIt: "Cultura",
  },
  cinema_teatro: {
    bg: "bg-[#EFEAFE]",
    text: "text-[#3B0764]",
    border: "border-[#CBB8FA]",
    markerBg: "#5B21B6",
    markerBorder: "#FFFFFF",
    shortLabelIt: "Teatro",
  },
  musica: {
    bg: "bg-[#FEECEB]",
    text: "text-[#7F1D1D]",
    border: "border-[#F8BABA]",
    markerBg: "#BE123C",
    markerBorder: "#FFFFFF",
    shortLabelIt: "Musica",
  },
  giochi_carte: {
    bg: "bg-[#E6F2FE]",
    text: "text-[#1E3A8A]",
    border: "border-[#A9D0FA]",
    markerBg: "#0369A1",
    markerBorder: "#FFFFFF",
    shortLabelIt: "Giochi",
  },
  ginnastica_dolce: {
    bg: "bg-[#E6F6EC]",
    text: "text-[#14532D]",
    border: "border-[#A7E3BC]",
    markerBg: "#0F766E",
    markerBorder: "#FFFFFF",
    shortLabelIt: "Movimento",
  },
  fotografia: {
    bg: "bg-[#E6F2FE]",
    text: "text-[#1E3A8A]",
    border: "border-[#A9D0FA]",
    markerBg: "#1E40AF",
    markerBorder: "#FFFFFF",
    shortLabelIt: "Foto",
  },
};

export const NOVELTY_LABELS_IT: Record<NoveltyPreference, string> = {
  familiar: "Attività familiari",
  balanced: "Mix equilibrato",
  exploratory: "Aperto a novità",
};

export const PACE_LABELS_IT: Record<SocialActivityPace, string> = {
  low: "Ritmo tranquillo",
  moderate: "Ritmo moderato",
  active: "Ritmo vivace",
};

export function getInterestLabel(tag: InterestTag): string {
  return INTEREST_TAG_LABELS_IT[tag] ?? tag;
}

export function getNeighborhoodLabel(neighborhood: Neighborhood): string {
  return NEIGHBORHOOD_LABELS_IT[neighborhood] ?? neighborhood;
}

export function getAccessibilityLabel(tag: AccessibilityTag): string {
  return ACCESSIBILITY_TAG_LABELS_IT[tag] ?? tag;
}

export function getTimeWindowLabel(code: TimeWindowCode): string {
  return TIME_WINDOW_LABELS_IT[code] ?? code;
}

export function getFirstName(displayName: string): string {
  return displayName.trim().split(/\s+/)[0] ?? displayName;
}

export function getTimeGreetingIt(date: Date = new Date()): string {
  const hour = date.getHours();
  if (hour < 13) return "Buongiorno";
  if (hour < 18) return "Buon pomeriggio";
  return "Buonasera";
}

const WEEKDAYS_SHORT_IT = ["DOM", "LUN", "MAR", "MER", "GIO", "VEN", "SAB"];
const MONTHS_SHORT_IT = [
  "GEN",
  "FEB",
  "MAR",
  "APR",
  "MAG",
  "GIU",
  "LUG",
  "AGO",
  "SET",
  "OTT",
  "NOV",
  "DIC",
];

const ROME_TZ = "Europe/Rome";

export function formatEventDateTile(isoString: string): {
  weekday: string;
  dayMonth: string;
} {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return { weekday: "---", dayMonth: "--" };
  }
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: ROME_TZ,
    weekday: "short",
    day: "numeric",
    month: "numeric",
  }).formatToParts(date);

  const weekdayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  const wdRaw = parts.find((p) => p.type === "weekday")?.value ?? "";
  const dayRaw = parts.find((p) => p.type === "day")?.value ?? "--";
  const monthNum = Number(parts.find((p) => p.type === "month")?.value ?? "0");
  const weekday = WEEKDAYS_SHORT_IT[weekdayMap[wdRaw] ?? -1] ?? "---";
  const month = MONTHS_SHORT_IT[monthNum - 1] ?? "---";
  return {
    weekday,
    dayMonth: `${dayRaw} ${month}`,
  };
}

export function formatEventDateTimeIt(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return new Intl.DateTimeFormat("it-IT", {
    timeZone: ROME_TZ,
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatEventTimeRangeIt(startIso: string, endIso: string): string {
  const start = new Date(startIso);
  const end = new Date(endIso);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return "";
  }
  const fmt = new Intl.DateTimeFormat("it-IT", {
    timeZone: ROME_TZ,
    hour: "2-digit",
    minute: "2-digit",
  });
  return `${fmt.format(start)} – ${fmt.format(end)}`;
}

export function formatNumberIt(value: number): string {
  return new Intl.NumberFormat("it-IT").format(value);
}

export function getInitials(displayName: string): string {
  const parts = displayName.trim().split(/\s+/);
  if (parts.length === 0) return "V";
  if (parts.length === 1) return (parts[0]?.[0] ?? "V").toUpperCase();
  return `${parts[0]?.[0] ?? ""}${parts[parts.length - 1]?.[0] ?? ""}`.toUpperCase();
}
