import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:net";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const Database = require("better-sqlite3");
const directory = mkdtempSync(join(tmpdir(), "vicini-invitation-event-http-"));
const database = join(directory, "test.db");
const env = {
  ...process.env,
  DEMO_MODE: "true",
  NEXT_PUBLIC_DEMO_MODE: "true",
  NEXT_PUBLIC_USE_MOCKS: "false",
  DATABASE_URL: database,
  NEXT_TELEMETRY_DISABLED: "1",
};
delete env.APP_ORIGIN;

const portProbe = createServer();
portProbe.listen(0, "127.0.0.1");
await once(portProbe, "listening");
const port = portProbe.address().port;
await new Promise((resolve) => portProbe.close(resolve));
const baseUrl = `http://127.0.0.1:${port}`;

async function execute(args) {
  const child = spawn(process.execPath, args, { env, stdio: "inherit" });
  const [code] = await once(child, "exit");
  assert.equal(code, 0, `Command failed: ${args.join(" ")}`);
}

async function startServer() {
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

async function expectStatus(response, expected) {
  if (response.status !== expected) {
    throw new Error(`Expected HTTP ${expected}, received ${response.status}: ${await response.text()}`);
  }
}

async function request(path, method, cookie, body, origin = baseUrl) {
  return fetch(baseUrl + path, {
    method,
    headers: {
      ...(origin ? { origin } : {}),
      ...(cookie ? { cookie } : {}),
      ...(body === undefined ? {} : { "content-type": "application/json" }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

async function switchPersona(userId) {
  const response = await request("/api/session/switch", "POST", undefined, { userId });
  await expectStatus(response, 200);
  return response.headers.get("set-cookie").split(";")[0];
}

function inspectSqlite(sql) {
  const db = new Database(database, { readonly: true });
  try {
    return sql(db);
  } finally {
    db.close();
  }
}

function eventPayload({ title, startsAt, inviteConnectionIds = ["usr_anna"], maxParticipants = 2 }) {
  return {
    title,
    description: "Un incontro tranquillo scelto direttamente dalla persona.",
    categoryTag: "lettura",
    secondaryTags: ["caffe_chiacchiere"],
    venueId: "venue_pv_biblioteca",
    startsAt,
    endsAt: new Date(Date.parse(startsAt) + 2 * 60 * 60 * 1000).toISOString(),
    maxParticipants,
    accessibilityTags: ["senza_barriere", "posti_a_sedere"],
    inviteConnectionIds,
  };
}

let app;
try {
  await execute(["node_modules/drizzle-kit/bin.cjs", "push"]);
  await execute(["--import", "tsx", "scripts/seed.ts"]);
  app = await startServer();

  const mariaCookie = await switchPersona("usr_maria");
  const annaCookie = await switchPersona("usr_anna");
  const giuseppeCookie = await switchPersona("usr_giuseppe");
  const startsAt = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString();
  const payload = eventPayload({ title: "Lettura scelta da Maria", startsAt });

  const create = await request("/api/events", "POST", mariaCookie, payload);
  await expectStatus(create, 201);
  const created = (await create.json()).data;
  const event = created.event;
  assert.equal(created.invitationsCreated, 1);
  assert.equal(event.title, payload.title);
  assert.equal(event.description, payload.description);
  assert.equal(event.categoryTag, payload.categoryTag);
  assert.deepEqual(event.secondaryTags, payload.secondaryTags);
  assert.equal(event.venueId, payload.venueId);
  assert.equal(event.startsAt, payload.startsAt);
  assert.equal(event.endsAt, payload.endsAt);
  assert.equal(event.maxParticipants, payload.maxParticipants);
  assert.deepEqual(event.accessibilityTags, payload.accessibilityTags);
  assert.equal(event.participantCount, 1);
  assert.equal(event.spotsRemaining, 1);
  const invitation = inspectSqlite((db) => db.prepare(
    "SELECT id, eventId, inviterId, inviteeId, status FROM event_invitations WHERE eventId = ?",
  ).get(event.id));
  assert.deepEqual(invitation, {
    id: invitation.id, eventId: event.id, inviterId: "usr_maria", inviteeId: "usr_anna", status: "pending",
  });

  const incoming = await request("/api/invitations?direction=received", "GET", annaCookie);
  await expectStatus(incoming, 200);
  const incomingInvitation = (await incoming.json()).data.invitations.find((item) => item.id === invitation.id);
  assert.equal(incomingInvitation?.inviteeId, "usr_anna");
  assert.equal(incomingInvitation?.status, "pending");

  const unauthorized = await request(`/api/invitations/${invitation.id}/respond`, "POST", mariaCookie, { action: "accept" });
  await expectStatus(unauthorized, 403);
  assert.equal(inspectSqlite((db) => db.prepare("SELECT status FROM event_invitations WHERE id = ?").get(invitation.id).status), "pending");
  assert.equal(inspectSqlite((db) => db.prepare(
    "SELECT count(*) AS total FROM event_participations WHERE eventId = ? AND userId = ?",
  ).get(event.id, "usr_anna").total), 0);

  const accepted = await request(`/api/invitations/${invitation.id}/respond`, "POST", annaCookie, { action: "accept" });
  await expectStatus(accepted, 200);
  assert.deepEqual(await accepted.json().then(({ data }) => data), {
    invitationId: invitation.id, eventId: event.id, status: "accepted", participantCount: 2, spotsRemaining: 0,
  });

  const duplicate = await request(`/api/invitations/${invitation.id}/respond`, "POST", annaCookie, { action: "accept" });
  await expectStatus(duplicate, 200);
  assert.deepEqual(await duplicate.json().then(({ data }) => data), {
    invitationId: invitation.id, eventId: event.id, status: "accepted",
  });

  const annaEvents = await request("/api/events?scope=upcoming", "GET", annaCookie);
  await expectStatus(annaEvents, 200);
  const recipientEvent = (await annaEvents.json()).data.events.find((item) => item.id === event.id);
  assert.ok(recipientEvent);
  assert.equal(recipientEvent.viewerStatus, "joined");
  assert.equal(recipientEvent.participantCount, 2);
  assert.equal(recipientEvent.spotsRemaining, 0);

  const pendingAfterAcceptance = await request("/api/invitations?direction=received", "GET", annaCookie);
  await expectStatus(pendingAfterAcceptance, 200);
  const invitationsAfterAcceptance = (await pendingAfterAcceptance.json()).data.invitations;
  const acceptedListEntry = invitationsAfterAcceptance.find((item) => item.id === invitation.id);
  assert.equal(acceptedListEntry?.status, "accepted");
  assert.equal(invitationsAfterAcceptance.filter((item) => item.id === invitation.id && item.status === "pending").length, 0);

  const dbState = inspectSqlite((db) => ({
    event: db.prepare("SELECT title, description, categoryTag, secondaryTags, venueId, startsAt, endsAt, maxParticipants, accessibilityTags FROM events WHERE id = ?").get(event.id),
    invitation: db.prepare("SELECT status, respondedAt FROM event_invitations WHERE id = ?").get(invitation.id),
    participants: db.prepare("SELECT userId, status FROM event_participations WHERE eventId = ? ORDER BY userId").all(event.id),
  }));
  assert.deepEqual(dbState.event, {
    title: payload.title, description: payload.description, categoryTag: payload.categoryTag,
    secondaryTags: JSON.stringify(payload.secondaryTags), venueId: payload.venueId,
    startsAt: payload.startsAt, endsAt: payload.endsAt, maxParticipants: payload.maxParticipants,
    accessibilityTags: JSON.stringify(payload.accessibilityTags),
  });
  assert.equal(dbState.invitation.status, "accepted");
  assert.ok(dbState.invitation.respondedAt);
  assert.deepEqual(dbState.participants, [
    { userId: "usr_anna", status: "joined" }, { userId: "usr_maria", status: "joined" },
  ]);
  assert.equal(dbState.participants.filter((row) => row.userId === "usr_anna").length, 1);
  assert.ok(dbState.participants.every((row) => row.status !== "attended"));

  const invalidInvitation = await request("/api/invitations/not-a-real-invitation/respond", "POST", annaCookie, { action: "accept" });
  await expectStatus(invalidInvitation, 404);
  const mockModeMismatch = await request("/api/invitations/inv_demo_1/respond", "POST", mariaCookie, { action: "accept" });
  await expectStatus(mockModeMismatch, 404);
  assert.equal((await mockModeMismatch.json()).error.code, "RESOURCE_NOT_FOUND");
  assert.equal(inspectSqlite((db) => db.prepare("SELECT id FROM event_invitations WHERE id = 'inv_demo_1'").get()), undefined);
  const invalidAction = await request(`/api/invitations/${invitation.id}/respond`, "POST", annaCookie, { action: "maybe" });
  await expectStatus(invalidAction, 400);

  const expiredPayload = eventPayload({ title: "Invito per attività passata", startsAt: new Date(Date.now() + 4 * 24 * 60 * 60 * 1000).toISOString() });
  const expiredCreate = await request("/api/events", "POST", mariaCookie, expiredPayload);
  await expectStatus(expiredCreate, 201);
  const expiredEvent = (await expiredCreate.json()).data.event;
  const expiredInvitation = inspectSqlite((db) => db.prepare("SELECT id FROM event_invitations WHERE eventId = ?").get(expiredEvent.id));
  const writeDb = new Database(database);
  writeDb.prepare("UPDATE events SET startsAt = ?, endsAt = ? WHERE id = ?").run(
    new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    new Date(Date.now() - 60 * 60 * 1000).toISOString(), expiredEvent.id,
  );
  writeDb.close();
  const expiredAcceptance = await request(`/api/invitations/${expiredInvitation.id}/respond`, "POST", annaCookie, { action: "accept" });
  await expectStatus(expiredAcceptance, 409);
  assert.equal((await expiredAcceptance.json()).error.code, "EVENT_ALREADY_STARTED");
  assert.equal(inspectSqlite((db) => db.prepare("SELECT status FROM event_invitations WHERE id = ?").get(expiredInvitation.id).status), "pending");
  assert.equal(inspectSqlite((db) => db.prepare(
    "SELECT count(*) AS total FROM event_participations WHERE eventId = ? AND userId = ?",
  ).get(expiredEvent.id, "usr_anna").total), 0);

  // Add a valid second recipient to the already full event to exercise the
  // capacity rejection path while keeping Maria and Anna's core flow intact.
  const capacityInvitationId = "inv_capacity_test";
  const capacityDb = new Database(database);
  capacityDb.prepare("INSERT INTO event_invitations (id, eventId, inviterId, inviteeId, status, createdAt) VALUES (?, ?, ?, ?, 'pending', ?)")
    .run(capacityInvitationId, event.id, "usr_maria", "usr_giuseppe", new Date().toISOString());
  capacityDb.close();
  const capacityReject = await request(`/api/invitations/${capacityInvitationId}/respond`, "POST", giuseppeCookie, { action: "accept" });
  await expectStatus(capacityReject, 409);
  assert.equal((await capacityReject.json()).error.code, "EVENT_FULL");
  assert.equal(inspectSqlite((db) => db.prepare("SELECT status FROM event_invitations WHERE id = ?").get(capacityInvitationId).status), "pending");
  assert.equal(inspectSqlite((db) => db.prepare(
    "SELECT count(*) AS total FROM event_participations WHERE eventId = ? AND userId = ?",
  ).get(event.id, "usr_giuseppe").total), 0);

  const consentPayload = eventPayload({ title: "Invito senza connessione attiva", startsAt: new Date(Date.now() + 6 * 24 * 60 * 60 * 1000).toISOString() });
  const consentCreate = await request("/api/events", "POST", mariaCookie, consentPayload);
  await expectStatus(consentCreate, 201);
  const consentEvent = (await consentCreate.json()).data.event;
  const consentInvitation = inspectSqlite((db) => db.prepare("SELECT id FROM event_invitations WHERE eventId = ?").get(consentEvent.id));
  const listedBeforeRemoval = await request("/api/invitations?direction=received", "GET", annaCookie);
  await expectStatus(listedBeforeRemoval, 200);
  assert((await listedBeforeRemoval.json()).data.invitations.some((item) => item.id === consentInvitation.id));

  const removeConnection = new Database(database);
  removeConnection.prepare("UPDATE social_relationships SET status = 'removed' WHERE pairKey = ?").run("usr_anna:usr_maria");
  removeConnection.close();
  for (const [direction, cookie] of [["received", annaCookie], ["sent", mariaCookie]]) {
    const listed = await request(`/api/invitations?direction=${direction}`, "GET", cookie);
    await expectStatus(listed, 200);
    const entries = (await listed.json()).data.invitations;
    assert(!entries.some((item) => item.id === consentInvitation.id));
    assert(entries.some((item) => item.eventId === event.id && item.status === "accepted"));
  }
  const eventAfterRemoval = await request(`/api/events/${consentEvent.id}`, "GET", annaCookie);
  await expectStatus(eventAfterRemoval, 200);
  assert.equal((await eventAfterRemoval.json()).data.event.viewerStatus, "none");
  const listAfterRemoval = await request("/api/events?scope=upcoming", "GET", annaCookie);
  await expectStatus(listAfterRemoval, 200);
  assert.equal((await listAfterRemoval.json()).data.events.find((item) => item.id === consentEvent.id).viewerStatus, "none");
  const noLongerConnected = await request(`/api/invitations/${consentInvitation.id}/respond`, "POST", annaCookie, { action: "accept" });
  await expectStatus(noLongerConnected, 403);
  assert.equal((await noLongerConnected.json()).error.code, "NOT_CONNECTED");
  assert.equal(inspectSqlite((db) => db.prepare("SELECT status FROM event_invitations WHERE id = ?").get(consentInvitation.id).status), "pending");
  assert.equal(inspectSqlite((db) => db.prepare(
    "SELECT count(*) AS total FROM event_participations WHERE eventId = ? AND userId = ?",
  ).get(consentEvent.id, "usr_anna").total), 0);

  const finalEvents = await request("/api/events?scope=upcoming", "GET", annaCookie);
  await expectStatus(finalEvents, 200);
  assert.equal((await finalEvents.json()).data.events.find((item) => item.id === event.id).participantCount, 2);
  const leave = await request(`/api/events/${event.id}/leave`, "POST", annaCookie);
  await expectStatus(leave, 200);
  assert.equal((await leave.json()).data.status, "left");
  const mineAfterLeaving = await request("/api/events?scope=mine", "GET", annaCookie);
  await expectStatus(mineAfterLeaving, 200);
  assert(!(await mineAfterLeaving.json()).data.events.some((item) => item.id === event.id));
  assert.equal(inspectSqlite((db) => db.prepare(
    "SELECT status FROM event_participations WHERE eventId = ? AND userId = ?",
  ).get(event.id, "usr_anna").status), "left");

  console.log("PASS invitation/event HTTP: create payload persistence, recipient authorization, origin, acceptance, withdrawal, idempotency, capacity, expiry, inactive contacts, refreshed lists and SQLite state");
} finally {
  if (app && app.exitCode === null) {
    const exited = once(app, "exit");
    app.kill();
    await exited;
  }
  rmSync(directory, { recursive: true, force: true });
}
