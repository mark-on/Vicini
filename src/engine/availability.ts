import { and, eq, gt, lt } from "drizzle-orm";
import type { TimeWindowCode } from "../contracts/taxonomy";
import type { Db } from "../db/client";
import { events, participations } from "../db/schema";

export function timeWindow(date: Date, timezone: string): TimeWindowCode {
  const values = new Intl.DateTimeFormat("en-GB", { timeZone: timezone, weekday: "short", hour: "2-digit", hourCycle: "h23" }).formatToParts(date);
  const day = values.find((part) => part.type === "weekday")?.value;
  const hour = Number(values.find((part) => part.type === "hour")?.value);
  return `${day === "Sat" || day === "Sun" ? "weekend" : "weekday"}_${hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening"}`;
}

export function overlapsEnrollment(db: Db, userId: string, start: string, end: string) {
  return !!db.select({ id: events.id }).from(participations).innerJoin(events, eq(events.id, participations.eventId))
    .where(and(eq(participations.userId, userId), eq(participations.status, "joined"),
      eq(events.status, "published"), lt(events.startsAt, end), gt(events.endsAt, start))).get();
}
