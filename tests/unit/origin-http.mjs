import assert from "node:assert/strict";
import { request as httpRequest } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:net";

const directory = mkdtempSync(join(tmpdir(), "vicini-origin-"));
const env = { ...process.env, DEMO_MODE: "true", DATABASE_URL: join(directory, "test.db") };
delete env.APP_ORIGIN;

async function execute(args) {
  const child = spawn(process.execPath, args, { env, stdio: "inherit" });
  const [code] = await once(child, "exit");
  assert.equal(code, 0);
}

async function start(port, configuredOrigin) {
  const child = spawn(process.execPath, [
    "node_modules/next/dist/bin/next", "start", "-H", "0.0.0.0", "-p", String(port),
  ], {
    env: { ...env, ...(configuredOrigin ? { APP_ORIGIN: configuredOrigin } : {}) },
    stdio: "inherit",
  });
  for (let attempt = 0; attempt < 80; attempt++) {
    await new Promise((resolve) => setTimeout(resolve, 100));
    const response = await fetch("http://127.0.0.1:" + port + "/api/session").catch(() => undefined);
    if (response?.ok) return child;
    if (child.exitCode !== null) throw new Error("Next exited before readiness");
  }
  child.kill();
  throw new Error("Next readiness timed out");
}

function rawPost(url, headers, body) {
  return new Promise((resolve, reject) => {
    const request = httpRequest(url, { method: "PUT", headers }, (response) => {
      response.resume();
      response.on("end", () => resolve({ status: response.statusCode }));
    });
    request.on("error", reject);
    request.end(body);
  });
}

async function check(port, configured) {
  const app = await start(port, configured ? "http://127.0.0.1:" + port : undefined);
  try {
    for (const host of ["127.0.0.1", "localhost"]) {
      const origin = "http://" + host + ":" + port;
      const response = await fetch(origin + "/api/session/switch", {
        method: "POST",
        headers: { origin, "content-type": "application/json" },
        body: JSON.stringify({ userId: "usr_maria" }),
      });
      const expected = configured && host === "localhost" ? 403 : 200;
      assert.equal(response.status, expected, await response.text());
      if (expected !== 200) continue;
      const cookie = response.headers.get("set-cookie").split(";")[0];
      const put = await fetch(origin + "/api/users/me/profile", {
        method: "PUT",
        headers: { origin, cookie, "content-type": "application/json" },
        body: JSON.stringify({ bioIt: "Verifica origine locale" }),
      });
      assert.equal(put.status, 200, await put.text());
      for (const malicious of [
        { origin: "https://evil.example" },
        { origin: "http://" + host + ":" + (port + 1) },
        { origin: "https://" + host + ":" + port },
        { origin, "sec-fetch-site": "cross-site" },
        { origin: "https://evil.example", "x-forwarded-host": "evil.example", "x-forwarded-proto": "https" },
        { origin, host: "evil.example:" + port },
      ]) {
        const payload = JSON.stringify({ bioIt: "Deve essere rifiutata" });
        const denied = malicious.host ? await rawPost(origin + "/api/users/me/profile",
          { ...malicious, cookie, "content-type": "application/json" }, payload) : await fetch(origin + "/api/users/me/profile", {
          method: "PUT",
          headers: { ...malicious, cookie, "content-type": "application/json" },
          body: JSON.stringify({ bioIt: "Deve essere rifiutata" }),
        });
        // APP_ORIGIN stays authoritative even if Host is spoofed.
        const hostSpoofWithConfiguredOrigin = configured && malicious.host;
        assert.equal(denied.status, hostSpoofWithConfiguredOrigin ? 200 : 403, JSON.stringify(malicious));
      }
      const forwarded = await fetch(origin + "/api/users/me/profile", {
        method: "PUT",
        headers: { origin, cookie, "content-type": "application/json", "x-forwarded-host": "evil.example", "x-forwarded-proto": "https" },
        body: JSON.stringify({ bioIt: "Forwarded ignorato" }),
      });
      assert.equal(forwarded.status, 200);
    }
  } finally {
    const exited = once(app, "exit");
    app.kill();
    await exited;
  }
}

try {
  await execute(["node_modules/drizzle-kit/bin.cjs", "push"]);
  await execute(["--import", "tsx", "scripts/seed.ts"]);
  const reservation = createServer();
  reservation.listen(Number(process.env.ORIGIN_TEST_PORT || 0), "127.0.0.1");
  await once(reservation, "listening");
  const port = reservation.address().port;
  await new Promise((resolve) => reservation.close(resolve));
  await check(port, false);
  await check(port, true);
  console.log("PASS actual Next HTTP origin validation: localhost/127.0.0.1 POST/PUT, APP_ORIGIN, malicious origins, cross-site, spoofed Host and forwarded headers");
} finally {
  rmSync(directory, { recursive: true, force: true });
}
