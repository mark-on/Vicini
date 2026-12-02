import { createHash, randomUUID } from "node:crypto";
import { ServerPlanningEnvelopeSchema, type OrganizeRequestDTO, type ServerPlanningEnvelope } from "../contracts/planner";
import { eq } from "drizzle-orm";
import { getDb } from "../db/client";
import { users } from "../db/schema";
import { ApiError } from "../domain/errors";
import { readProfile } from "../domain/profile";
import { discoverEvents, discoverPeople } from "./discovery";
import { rankOptions } from "./options";
import { planNeighbors } from "./planning";
import { connectionsFor } from "./social-graph";

export function buildPlanningEnvelope(sessionUserId: string, request: OrganizeRequestDTO, now = new Date()): ServerPlanningEnvelope {
  return getDb().transaction((db) => {
    const user = db.select().from(users).where(eq(users.id, sessionUserId)).get();
    if (user?.role !== "senior") throw new ApiError("FORBIDDEN_ROLE", "La pianificazione è riservata ai partecipanti.");
    const me = readProfile(user.id, db, now);
    const actor = { userId: user.id, role: user.role, displayName: user.displayName,
      timezone: user.timezone, neighborhood: me.profile.neighborhood };
    const { connected, related } = connectionsFor(db, actor.userId);
    if (request.neighborConnectionIds?.some((id) => !connected.has(id))) {
      throw new ApiError("NOT_CONNECTED", "Scegli solo i tuoi contatti.");
    }
    const objective = request.objective;
    const excludes = new Set(request.excludeIds);
    const people = objective.objectiveType === "discover_people";
    const groups = objective.objectiveType === "organize_neighbors_activity" || objective.objectiveType === "maintain_relationships";
    const pool = people ? discoverPeople(db, me, related, excludes, now) : groups
      ? planNeighbors(db, actor, me, request, connected, now)
      : discoverEvents(db, actor, me, request, connected, excludes, now);
    const { feasibleOptions, pseudonymMap } = rankOptions(pool);
    const envelopeId = "ctx_" + randomUUID();
    const topInterests = [...me.effectiveWeights].filter(({ weight }) => weight > 0).sort((a, b) => b.weight - a.weight)
      .slice(0, 8).map(({ tag, weight, boostedByDailyQuestion }) => ({ tag, weight, boostedByDailyQuestion }));
    const fingerprint = createHash("sha256").update(JSON.stringify([actor.userId, me.profile.updatedAt, feasibleOptions, pseudonymMap])).digest("hex");
    return ServerPlanningEnvelopeSchema.parse({
      envelopeId, sessionUserId: actor.userId, createdAt: now.toISOString(), expiresAt: new Date(now.getTime() + 15 * 60000).toISOString(),
      stateFingerprint: fingerprint, pseudonymMap,
      ...(!feasibleOptions.length ? { emptyReasonCode: people ? "NO_DISCOVERABLE_PEOPLE" :
        groups ? connected.size ? "NO_COMPATIBLE_TIME_SLOTS" : "NO_CONSENTED_NEIGHBORS" : "NO_UPCOMING_EVENTS" } : {}),
      plannerContext: {
        contextId: envelopeId, objective,
        principles: { respectUserAutonomy: true, respectLowActivityPace: me.profile.socialActivityPace,
          allowOverrideTopNumericalRank: true, avoidSocialPressure: true, mustCiteOnlyProvidedEvidenceIds: true, noUnverifiedConfidenceClaims: true },
        userProfileSummary: { noveltyPreference: me.profile.noveltyPreference, socialActivityPace: me.profile.socialActivityPace,
          dataSufficiency: topInterests.length > 2 ? "sufficient" : topInterests.length ? "limited" : "cold_start",
          recentDeclineCount: 0, topInterests, recentActivityCategories: [] },
        feasibleOptions,
      },
    });
  });
}
