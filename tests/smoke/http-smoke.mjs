import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:net";
import { once } from "node:events";
const directory = mkdtempSync(join(tmpdir(), "vicini-http-smoke-"));
const env = { ...process.env, DEMO_MODE:"true", DATABASE_URL:join(directory,"smoke.db") };
let origin;
let app;

async function child(args) {
  const processChild = spawn(process.execPath, args, { env, stdio: ["ignore","pipe","pipe"] });
  let stdout = "";
  let stderr = "";
  processChild.stdout.on("data", (chunk) => stdout += chunk);
  processChild.stderr.on("data", (chunk) => stderr += chunk);
  const [code] = await once(processChild,"exit");
  assert.equal(code,0,stderr);
  return stdout.trim();
}

async function run() {
  await child(["--import","tsx","scripts/demo-reset.ts"]);
  const portReservation = createServer();
  portReservation.listen(0,"127.0.0.1");
  await once(portReservation,"listening");
  const port = portReservation.address().port;
  await new Promise(resolve => portReservation.close(resolve));
  origin = "http://127.0.0.1:" + port;
  app = spawn(process.execPath, ["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",String(port)], { env, stdio:"inherit" });
  let res;
  for (let i=0; i<40 && !res; i++) {
    await new Promise(resolve => setTimeout(resolve,250));
    res = await fetch(origin + "/api/session").catch(() => undefined);
  }
  assert.equal(res?.status, 200);
  const { demoPersonas } = (await res.json()).data;
  assert.equal(demoPersonas.filter(({ role }) => role === "senior").length, 5);
  assert.equal(demoPersonas.filter(({ role }) => role === "caregiver").length, 2);
  async function request(url, status, cookie, body) {
    const response = await fetch(origin+url,{method: body === undefined ? "GET" : "POST", headers: {...(cookie && {cookie}), ...(body !== undefined && {"content-type": "application/json"})}, body: body === undefined ? undefined : JSON.stringify(body)});
    const payload = await response.json();
    assert.equal(response.status,status,JSON.stringify(payload));
    return { data: payload.data, cookie: response.headers.get("set-cookie")?.split(";")[0] };
  }
  await request("/api/events",401);
  const maria = (await request("/api/session/switch",200,undefined,{userId:"usr_maria"})).cookie;
  const list = (await request("/api/events?neighborhood=porta_venezia&bbox=45.4,9.1,45.6,9.3",200,maria)).data;
  assert.equal(list.events.length,1);
  const detail = (await request("/api/events/"+list.events[0].id,200,maria)).data.event;
  assert.equal(detail.venueId, list.events[0].venueId);
  assert.equal(detail.spotsRemaining,list.events[0].spotsRemaining);
  const time = Date.now();
  const created = (await request("/api/events",201,maria,{title:"Prova di quartiere", description:"Evento di prova con un ultimo posto disponibile.", categoryTag:"lettura", venueId:detail.venueId, startsAt:new Date(time+86400000).toISOString(), endsAt:new Date(time+90000000).toISOString(), maxParticipants:2, accessibilityTags:[]})).data.event;
  const anna = (await request("/api/session/switch",200,undefined,{userId:"usr_anna"})).cookie;
  const giuseppe = (await request("/api/session/switch",200,undefined,{userId:"usr_giuseppe"})).cookie;
  const joined = await Promise.all([anna,giuseppe].map(cookie => fetch(origin+"/api/events/"+created.id+"/join",{method:"POST",headers:{cookie}})));
  assert.deepEqual(joined.map(response=>response.status).sort(),[200,409]);
  const full = (await request("/api/events/"+created.id,200,maria)).data.event;
  assert.equal(full.spotsRemaining,0);
  await request("/api/events/"+created.id+"/leave",200,joined[0].status === 200 ? anna : giuseppe,{});
  const profile = (await request("/api/users/me/profile",200,maria)).data;
  assert.equal(profile.profile.userId,"usr_maria");
  const daily = (await request("/api/daily-question/today",200,maria)).data;
  assert.equal(daily.status,"pending");
  const answer = { questionId: daily.question.id, scheduledDate: daily.scheduledDate, status: "answered", selectedOptionId: daily.question.options[0].optionId };
  assert.equal((await request("/api/daily-question/answer",200,maria,answer)).data.idempotentReplay,false);
  assert.equal((await request("/api/daily-question/answer",200,maria,answer)).data.idempotentReplay,true);
  const updated = (await request("/api/users/me/profile",200,maria)).data;
  assert(updated.inferredInterests.length > 0);
  assert.equal((await request("/api/connections",200,maria)).data.accepted.length,2);
  const invitedEvent = (await request("/api/events",201,maria,{title:"Attività con invito", description:"Evento sociale di prova per verificare il flusso inviti.", categoryTag:"lettura", venueId:detail.venueId, startsAt:new Date(time+172800000).toISOString(), endsAt:new Date(time+176400000).toISOString(), maxParticipants:2, accessibilityTags:[], inviteConnectionIds:["usr_anna"]})).data;
  assert.equal(invitedEvent.invitationsCreated,1);
  const entries = (await request("/api/invitations",200,anna)).data.invitations;
  const invitation = entries.find(entry => entry.eventId === invitedEvent.event.id);
  assert.equal(invitation?.status,"pending");
  await request("/api/invitations/"+invitation.id+"/respond",403,giuseppe,{action:"accept"});
  assert.equal((await request("/api/invitations/"+invitation.id+"/respond",200,anna,{action:"accept"})).data.participantCount,2);
  const proposalId = await child(["--import","tsx","tests/smoke/prepare-proposal.ts"]);
  env.SMOKE_PROPOSAL_ID = proposalId;
  const confirmations = await Promise.all(Array.from({length:4}, () => child(["--import","tsx","tests/smoke/proposal-worker.ts"]).then(JSON.parse)));
  assert.equal(confirmations.filter(result => !result.idempotentReplay).length,1);
  assert.equal(new Set(confirmations.map(result => result.createdEvent.event.id)).size,1);
  const eventId = confirmations[0].createdEvent.event.id;
  const pending = (await request("/api/invitations",200,giuseppe)).data.invitations.find(invite => invite.eventId === eventId);
  assert.equal(pending.status,"pending");
  await request("/api/invitations/"+pending.id+"/respond",200,giuseppe,{action:"accept"});
  assert.equal((await request("/api/events/"+eventId,200,maria)).data.event.participantCount,2);
  const person = (await request("/api/connections/request",201,maria,{targetUserId:"usr_carlo"})).data;
  const carlo = (await request("/api/session/switch",200,undefined,{userId:"usr_carlo"})).cookie;
  await request("/api/connections/"+person.relationshipId+"/respond",200,carlo,{action:"accept"});
  console.log("PASS HTTP demo session, Daily Question, events, participation, connections, proposal persistence, concurrent transactional retries and independent invitation acceptance");
}
run().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => {
  if (app) {
    app.kill();
    await once(app,"exit");
  }
  rmSync(directory,{recursive:true,force:true});
});
