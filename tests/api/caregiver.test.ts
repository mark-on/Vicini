import { generateSQLiteDrizzleJson, generateSQLiteMigration } from "drizzle-kit/api";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { CAREGIVER_DEFAULT_GRANTS } from "@/contracts/caregiver";
import { getDb } from "@/db/client";
import * as schema from "@/db/schema";
import { seedDemo } from "@/db/seed";
import { caregiverSummary, updateCaregiverGrants } from "@/services/caregiver";

const directory = mkdtempSync(join(tmpdir(), "vicini-caregiver-test-"));
const database = join(directory, "test.db");
const reference = new Date("2026-12-02T12:00:00.000Z");
const maria = { userId: "usr_maria", displayName: "Maria Rossi", role: "senior" as const,
  timezone: "Europe/Rome", neighborhood: "porta_venezia" as const };
const luca = { userId: "usr_luca", displayName: "Luca Rossi", role: "caregiver" as const,
  timezone: "Europe/Rome", neighborhood: null };
const sara = { userId: "usr_sara", displayName: "Sara Bianchi", role: "caregiver" as const,
  timezone: "Europe/Rome", neighborhood: null };

let opened = false;

beforeAll(async () => {
  vi.stubEnv("DATABASE_URL", database);
  const empty = await generateSQLiteDrizzleJson({});
  const current = await generateSQLiteDrizzleJson(schema);
  const statements = await generateSQLiteMigration(empty, current);
  const db = getDb();
  opened = true;
  db.$client.exec(statements.join("\n"));
  seedDemo(db, "2026-12-02");
});

afterAll(() => {
  if (opened) getDb().$client.close();
  vi.unstubAllEnvs();
  rmSync(directory, { recursive: true, force: true });
});

it("serves only separately granted sections and excludes third-party identities", () => {
  const summary = caregiverSummary(luca, maria.userId, reference);
  expect(summary.grantedScopes).not.toContain("synthetic_location");
  expect(summary.sections.senior_summary.status).toBe("available");
  expect(summary.sections.connections_count).toMatchObject({ status: "available", data: { acceptedConnectionsCount: 2 } });
  expect(summary.sections.synthetic_steps).toMatchObject({ status: "available", data: { sourceMeta: { isSynthetic: true } } });
  expect(summary.sections.recorded_activity_index).toMatchObject({ status: "available", data: {
    confirmedAttendedEventsCount: 3, distinctAttendanceDaysCount: 3, countedParticipationStatus: "attended",
  } });
  expect(summary.sections.synthetic_location).toMatchObject({ status: "not_shared" });
  const payload = JSON.stringify(summary);
  expect(payload).not.toContain("Anna Conti");
  expect(payload).not.toContain("usr_anna");
});

it("denies missing and revoked caregiver relationships", () => {
  expect(() => caregiverSummary(sara, maria.userId, reference)).toThrowError(expect.objectContaining({ code: "CAREGIVER_PERMISSION_REVOKED" }));
  expect(() => caregiverSummary(sara, "usr_lucia", reference)).toThrowError(expect.objectContaining({ code: "CAREGIVER_PERMISSION_REVOKED" }));
});

it("applies independent grants, explicit revocation, and insufficient-data states", () => {
  updateCaregiverGrants("usr_anna", { caregiverUserId: sara.userId, grants: {
    ...CAREGIVER_DEFAULT_GRANTS, senior_summary: true, synthetic_location: true, recorded_activity_index: true,
  } });
  const summary = caregiverSummary(sara, "usr_anna", reference);
  expect(summary.sections.senior_summary.status).toBe("available");
  expect(summary.sections.synthetic_location).toMatchObject({ status: "available", data: { sourceMeta: { isSynthetic: true } } });
  expect(summary.sections.connections_count.status).toBe("not_shared");
  expect(summary.sections.recorded_activity_index).toMatchObject({ status: "insufficient_data" });

  const revoked = updateCaregiverGrants("usr_anna", { caregiverUserId: sara.userId, relationshipStatus: "revoked", grants: {
    ...CAREGIVER_DEFAULT_GRANTS, senior_summary: true,
  } });
  expect(revoked).toMatchObject({ relationshipStatus: "revoked", grantedScopes: [], revokedAt: expect.any(String) });
  expect(() => caregiverSummary(sara, "usr_anna", reference)).toThrowError(expect.objectContaining({ code: "CAREGIVER_PERMISSION_REVOKED" }));
});
