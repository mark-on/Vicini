import { eq, or } from "drizzle-orm";
import type { Db } from "../db/client";
import { relationships } from "../db/schema";

export function connectionsFor(db: Db, actor: string) {
  const connected = new Set<string>();
  const related = new Set<string>();
  const rows = db.select().from(relationships).where(or(eq(relationships.requesterId, actor), eq(relationships.addresseeId, actor))).all();
  for (const row of rows) {
    const other = row.requesterId === actor ? row.addresseeId : row.requesterId;
    related.add(other);
    if (row.status === "accepted") connected.add(other);
  }
  return { connected, related };
}
