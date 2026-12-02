import { and, eq } from "drizzle-orm";
import type { InterestOverrideRequest, InterestOverrideResponse, UpdateProfileRequest } from "../contracts/profile";
import { getDb } from "../db/client";
import { availabilities, interestOverrides, interests, profiles } from "../db/schema";
import { readProfile } from "../domain/profile";
import { ApiError } from "./http";

export { readProfile } from "../domain/profile";

export function updateProfile(userId: string, input: UpdateProfileRequest) {
  return getDb().transaction((tx) => {
    const { explicitInterests, availabilities: slots, ...fields } = input;
    const now = new Date().toISOString();
    if (!tx.update(profiles).set({ ...fields, updatedAt: now }).where(eq(profiles.userId, userId)).run().changes) {
      throw new ApiError("RESOURCE_NOT_FOUND", "Profilo non trovato.");
    }
    if (explicitInterests) {
      tx.delete(interests).where(eq(interests.userId, userId)).run();
      tx.insert(interests).values([...new Set(explicitInterests)].map((tag) => ({ userId, tag, updatedAt: now }))).run();
    }
    if (slots) {
      tx.delete(availabilities).where(eq(availabilities.userId, userId)).run();
      for (const slot of slots) tx.insert(availabilities).values({ ...slot, userId }).onConflictDoNothing().run();
    }
    return readProfile(userId, tx);
  }, { behavior: "immediate" });
}

export function overrideInterest(userId: string, request: InterestOverrideRequest): InterestOverrideResponse {
  return getDb().transaction((tx) => {
    const { tag, action } = request;
    const now = new Date().toISOString();
    const current = readProfile(userId, tx);
    if (action === "suppress") {
      tx.insert(interestOverrides).values({ userId, tag, suppressedAt: now })
        .onConflictDoUpdate({ target: [interestOverrides.userId, interestOverrides.tag], set: { suppressedAt: now } }).run();
    } else {
      if (action === "promote" && !current.explicitInterests.includes(tag)) {
        if (current.explicitInterests.length >= 8) throw new ApiError("VALIDATION_ERROR", "Puoi scegliere fino a otto interessi.");
        tx.insert(interests).values({ userId, tag, updatedAt: now }).run();
      }
      tx.delete(interestOverrides).where(and(eq(interestOverrides.userId, userId), eq(interestOverrides.tag, tag))).run();
    }
    tx.update(profiles).set({ updatedAt: now }).where(eq(profiles.userId, userId)).run();
    const { explicitInterests, suppressedTags, effectiveWeights } = readProfile(userId, tx);
    return { explicitInterests, suppressedTags, effectiveWeights };
  }, { behavior: "immediate" });
}
