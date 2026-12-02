import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { resetDemoDatabase } from "@/db/reset";
import { openDb } from "@/db/client";
import { events, questions } from "@/db/schema";
import { seedDemo } from "@/db/seed";

it("resets all demo state and reproduces the same catalog and schedule", async () => {
  const directory = mkdtempSync(join(tmpdir(), "vicini-reset-"));
  const path = join(directory, "demo.db");
  try {
    await resetDemoDatabase(path,"2026-12-02");
    let connection = openDb(path);
    const original = connection.db.select().from(events).orderBy(events.id).all();
    expect(connection.db.select().from(questions).all()).toHaveLength(16);
    seedDemo(connection.db,"2026-12-02");
    expect(original.filter((event) => event.startsAt < "2026-12-02T00:00:00.000Z")).toHaveLength(3);
    expect(original.filter((event) => event.startsAt >= "2026-12-02T00:00:00.000Z")).toHaveLength(2);
    expect(connection.db.select().from(events).orderBy(events.id).all()).toEqual(original);
    connection.db.delete(events).run();
    connection.sqlite.close();
    await resetDemoDatabase(path,"2026-12-02");
    connection = openDb(path);
    expect(connection.db.select().from(events).orderBy(events.id).all()).toEqual(original);
    expect(connection.sqlite.pragma("foreign_key_check")).toEqual([]);
    connection.sqlite.close();
  } finally {
    rmSync(directory,{ recursive:true, force:true });
  }
});
