import { generateSQLiteDrizzleJson, generateSQLiteMigration } from "drizzle-kit/api";
import { eq } from "drizzle-orm";
import { beforeAll, afterAll, expect, it } from "vitest";
import { openDb } from "@/db/client";
import * as schema from "@/db/schema";
import { seedDemo } from "@/db/seed";
import { readProfile } from "@/domain/profile";
import { discoverPeople } from "@/engine/discovery";
import { connectionsFor } from "@/engine/social-graph";
import { rankOptions } from "@/engine/options";
import { CandidateOptionSchema } from "@/contracts";

const { db, sqlite } = openDb(":memory:");
const now = new Date("2026-12-10T12:00:00Z");
beforeAll(async () => {
  sqlite.exec((await generateSQLiteMigration(await generateSQLiteDrizzleJson({}), await generateSQLiteDrizzleJson(schema))).join("\n"));
  seedDemo(db, "2026-12-02");
  db.update(schema.profiles).set({ discoverable: true, neighborhood: "porta_venezia" }).where(eq(schema.profiles.userId, "usr_lucia")).run();
  db.insert(schema.interests).values({ userId: "usr_carlo", tag: "lettura", updatedAt: now.toISOString() }).run();
});
afterAll(() => sqlite.close());

function options() {
  const me = readProfile("usr_maria", db, now);
  const related = connectionsFor(db, me.profile.userId).related;
  return rankOptions(discoverPeople(db, me, related, new Set(), now));
}

it("provides grounded new-connection evidence for multiple independent discovery candidates", () => {
  const { feasibleOptions, pseudonymMap } = options();
  expect(feasibleOptions).toHaveLength(2);
  for (const candidate of feasibleOptions) {
    expect(CandidateOptionSchema.safeParse(candidate).success).toBe(true);
    expect(candidate.evidence).toContainEqual(expect.objectContaining({
      factCode: "NEW_PEOPLE_OPPORTUNITY", factDetail: { newPeopleCount: 1 },
    }));
    expect(candidate.evidence.some((item) => item.factCode === "MUTUAL_CONNECTION_BRIDGE")).toBe(false);
  }
  const carlo = feasibleOptions.find((option) => pseudonymMap[option.optionToken]?.targetType === "discoverable_person" &&
    (pseudonymMap[option.optionToken] as { targetUserId: string }).targetUserId === "usr_carlo");
  expect(carlo?.evidence).toContainEqual(expect.objectContaining({ factCode: "EXPLICIT_INTEREST_MATCH", factDetail: { interestTag: "lettura" } }));
  expect(JSON.stringify(feasibleOptions)).not.toMatch(/usr_|Maria|Carlo|Lucia/);
});

it("requires confirmed attendance on both sides and visible participation for history", () => {
  const eventId = "evt_passeggiata_01";
  db.insert(schema.participations).values(["usr_maria", "usr_carlo"].map((userId) => ({
    eventId, userId, status: "joined" as const, joinedAt: now.toISOString(), updatedAt: now.toISOString(),
  }))).run();
  expect(options().feasibleOptions.flatMap((item) => item.evidence).some((item) => item.factCode === "CO_ATTENDANCE_HISTORY")).toBe(false);
  db.update(schema.participations).set({ status: "attended" }).where(eq(schema.participations.eventId, eventId)).run();
  expect(options().feasibleOptions.flatMap((item) => item.evidence)).toContainEqual(expect.objectContaining({
    factCode: "CO_ATTENDANCE_HISTORY", factDetail: { sharedPastEventsCount: 1 },
  }));
  db.update(schema.profiles).set({ showInEventLists: false }).where(eq(schema.profiles.userId, "usr_carlo")).run();
  expect(options().feasibleOptions.flatMap((item) => item.evidence).some((item) => item.factCode === "CO_ATTENDANCE_HISTORY")).toBe(false);
});

it("removes opted-out candidates and their facts", () => {
  db.update(schema.profiles).set({ discoverable: false }).where(eq(schema.profiles.userId, "usr_carlo")).run();
  const result = options();
  expect(result.feasibleOptions).toHaveLength(1);
  expect(JSON.stringify(result.pseudonymMap)).not.toContain("usr_carlo");
  expect(result.feasibleOptions[0]?.evidence.some((item) => item.factCode === "EXPLICIT_INTEREST_MATCH")).toBe(false);
});
