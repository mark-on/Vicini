export const ROME_TIMEZONE = "Europe/Rome";
export const EVENT_CREATION_DATE_MESSAGE = "Scegli una data da domani in poi.";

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

export function pad2(n: number): string {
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

export function minimumEventDate(now = new Date()): string {
  return addDaysToDateStr(getRomeDateParts(now).dateStr, 1);
}

export function isEventCreationDateAllowed(startsAt: Date, now = new Date()): boolean {
  return getRomeDateParts(startsAt).dateStr >= minimumEventDate(now);
}
