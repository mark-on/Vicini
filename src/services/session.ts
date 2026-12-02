import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, isNotNull, lte } from "drizzle-orm";
import { cookies } from "next/headers";
import type { GetSessionResponse, SessionUserDTO } from "../contracts/session";
import { getDb } from "../db/client";
import { profiles, sessions, users } from "../db/schema";
import { ApiError } from "./http";

export const sessionCookie = "vicini_session";
const sessionDuration = 8 * 60 * 60;
const hash = (token: string) => createHash("sha256").update(token).digest("hex");
const demoEnabled = () => process.env.DEMO_MODE === "true";

export async function activeUser(): Promise<SessionUserDTO | null> {
  if (!demoEnabled()) return null;
  const token = (await cookies()).get(sessionCookie)?.value;
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  return getDb().select({
    userId: users.id, displayName: users.displayName, role: users.role,
    timezone: users.timezone, neighborhood: profiles.neighborhood,
  }).from(sessions).innerJoin(users, eq(users.id, sessions.userId))
    .leftJoin(profiles, eq(profiles.userId, users.id))
    .where(and(eq(sessions.tokenHash, hash(token)), gt(sessions.expiresAt, new Date().toISOString()), isNotNull(users.demoNote)))
    .get() ?? null;
}

export async function requireSenior() {
  const user = await activeUser();
  if (!user) throw new ApiError("UNAUTHENTICATED", "Scegli una persona per continuare.");
  if (user.role !== "senior") throw new ApiError("FORBIDDEN_ROLE", "Questa funzione è riservata ai partecipanti.");
  return user;
}

export async function requireCaregiver() {
  const user = await activeUser();
  if (!user) throw new ApiError("UNAUTHENTICATED", "Scegli una persona per continuare.");
  if (user.role !== "caregiver") throw new ApiError("FORBIDDEN_ROLE", "Questa funzione è riservata ai caregiver autorizzati.");
  return user;
}

export async function getSession(): Promise<GetSessionResponse> {
  if (!demoEnabled()) return { activeUser: null, demoMode: false, demoPersonas: [] };
  const people = getDb().select({
    userId: users.id, displayName: users.displayName, role: users.role, ageRange: profiles.ageRange,
    neighborhood: profiles.neighborhood, shortRoleNoteIt: users.demoNote,
  }).from(users).leftJoin(profiles, eq(profiles.userId, users.id)).where(isNotNull(users.demoNote)).orderBy(users.id).all();
  return { activeUser: await activeUser(), demoMode: true, demoPersonas: people.map((user) => ({ ...user, shortRoleNoteIt: user.shortRoleNoteIt ?? "Persona demo" })) };
}

export async function switchSession(userId: string, secure: boolean) {
  if (!demoEnabled()) throw new ApiError("FORBIDDEN_ROLE", "La modalità dimostrativa non è attiva.");
  const db = getDb();
  const user = db.select({
    userId: users.id, displayName: users.displayName, role: users.role, timezone: users.timezone, neighborhood: profiles.neighborhood,
  }).from(users).leftJoin(profiles, eq(profiles.userId, users.id))
    .where(and(eq(users.id, userId), isNotNull(users.demoNote))).get();
  if (!user) throw new ApiError("RESOURCE_NOT_FOUND", "Persona dimostrativa non trovata.");
  const jar = await cookies();
  const previous = jar.get(sessionCookie)?.value;
  const token = randomBytes(32).toString("hex");
  db.transaction((tx) => {
    tx.delete(sessions).where(lte(sessions.expiresAt, new Date().toISOString())).run();
    if (previous) tx.delete(sessions).where(eq(sessions.tokenHash, hash(previous))).run();
    tx.insert(sessions).values({ tokenHash: hash(token), userId, expiresAt: new Date(Date.now() + sessionDuration * 1000).toISOString() }).run();
  }, { behavior: "immediate" });
  jar.set(sessionCookie, token, { httpOnly: true, sameSite: "lax", secure, maxAge: sessionDuration, path: "/" });
  return { activeUser: user };
}
