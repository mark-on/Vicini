import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:net";

const directory = mkdtempSync(join(tmpdir(), "vicini-caregiver-http-"));
const portProbe = createServer();
portProbe.listen(0, "127.0.0.1");
await once(portProbe, "listening");
const port = portProbe.address().port;
await new Promise((resolve) => portProbe.close(resolve));
const baseUrl = `http://127.0.0.1:${port}`;
const env = { ...process.env, DEMO_MODE: "true", DATABASE_URL: join(directory, "test.db"), NEXT_TELEMETRY_DISABLED: "1" };
delete env.APP_ORIGIN;

async function execute(args) {
  const child = spawn(process.execPath, args, { env, stdio: "inherit" });
  const [code] = await once(child, "exit");
  assert.equal(code, 0);
}

async function start() {
  const child = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", String(port)], {
    env, stdio: "inherit",
  });
  for (let attempt = 0; attempt < 80; attempt++) {
    await new Promise((resolve) => setTimeout(resolve, 100));
    const response = await fetch(baseUrl + "/api/session").catch(() => undefined);
    if (response?.ok) return child;
    if (child.exitCode !== null) throw new Error("Next exited before readiness");
  }
  child.kill();
  throw new Error("Next readiness timed out");
}

async function switchTo(userId) {
  const response = await fetch(baseUrl + "/api/session/switch", {
    method: "POST", headers: { origin: baseUrl, "content-type": "application/json" },
    body: JSON.stringify({ userId }),
  });
  await expectStatus(response, 200);
  return response.headers.get("set-cookie").split(";")[0];
}

async function expectStatus(response, status) {
  if (response.status !== status) throw new Error(`Expected HTTP ${status}, received ${response.status}: ${await response.text()}`);
}

async function json(url, method, cookie, body) {
  return fetch(baseUrl + url, {
    method, headers: { origin: baseUrl, cookie, "content-type": "application/json" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

try {
  await execute(["node_modules/drizzle-kit/bin.cjs", "push"]);
  await execute(["--import", "tsx", "scripts/seed.ts"]);
  const app = await start();
  try {
    const lucaCookie = await switchTo("usr_luca");
    const grantedSummary = await json("/api/caregiver/summary/usr_maria", "GET", lucaCookie);
    await expectStatus(grantedSummary, 200);
    const summary = (await grantedSummary.json()).data;
    assert.equal(summary.sections.recorded_activity_index.data.distinctAttendanceDaysCount, 3);
    assert.equal(summary.sections.synthetic_location.status, "not_shared");
    assert.equal(JSON.stringify(summary).includes("usr_anna"), false);

    const revokedSummary = await json("/api/caregiver/summary/usr_lucia", "GET", lucaCookie);
    assert.equal(revokedSummary.status, 403);

    const saraCookie = await switchTo("usr_sara");
    const unauthorizedSummary = await json("/api/caregiver/summary/usr_maria", "GET", saraCookie);
    assert.equal(unauthorizedSummary.status, 403);

    const caregiverWrite = await json("/api/users/me/caregiver-grants", "PUT", lucaCookie, {
      caregiverUserId: "usr_sara", grants: {
        senior_summary: true, connections_count: false, upcoming_activities: false, activity_history: false,
        interests: false, synthetic_steps: false, recorded_activity_index: false, synthetic_location: true,
      },
    });
    await expectStatus(caregiverWrite, 403);

    const mariaCookie = await switchTo("usr_maria");
    const grantList = await json("/api/users/me/caregiver-grants", "GET", mariaCookie);
    await expectStatus(grantList, 200);
    assert.ok((await grantList.json()).data.relationships.some((relation) => relation.caregiverUserId === "usr_luca"));
    const grantWrite = await json("/api/users/me/caregiver-grants", "PUT", mariaCookie, {
      caregiverUserId: "usr_sara", grants: {
        senior_summary: false, connections_count: false, upcoming_activities: false, activity_history: false,
        interests: false, synthetic_steps: false, recorded_activity_index: false, synthetic_location: true,
      },
    });
    await expectStatus(grantWrite, 200);

    const summaryAfterGrant = await json("/api/caregiver/summary/usr_maria", "GET", saraCookie);
    await expectStatus(summaryAfterGrant, 200);
    const protectedSections = (await summaryAfterGrant.json()).data.sections;
    assert.equal(protectedSections.synthetic_location.status, "available");
    assert.equal(protectedSections.senior_summary.status, "not_shared");

    const revoke = await json("/api/users/me/caregiver-grants", "PUT", mariaCookie, {
      caregiverUserId: "usr_sara", relationshipStatus: "revoked", grants: {
        senior_summary: true, connections_count: false, upcoming_activities: false, activity_history: false,
        interests: false, synthetic_steps: false, recorded_activity_index: false, synthetic_location: false,
      },
    });
    await expectStatus(revoke, 200);
    const afterRevoke = await json("/api/caregiver/summary/usr_maria", "GET", saraCookie);
    assert.equal(afterRevoke.status, 403);
  } finally {
    const exited = once(app, "exit");
    app.kill();
    await exited;
  }
  console.log("PASS caregiver Next HTTP smoke: role authorization, granular grants, third-party privacy and revocation");
} finally {
  rmSync(directory, { recursive: true, force: true });
}
