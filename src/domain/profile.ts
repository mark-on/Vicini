import { and, eq, lte } from "drizzle-orm";
import type { GetProfileResponse, InferredInterestDTO } from "../contracts/profile";
import { INTEREST_TAGS, type InterestTag } from "../contracts/taxonomy";
import { getDb, type Db } from "../db/client";
import { answers, availabilities, interestOverrides, interests, profiles, questions, users } from "../db/schema";
import { ApiError } from "./errors";

export function localDate(timezone: string, time = new Date()) {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(time);
}

export function readProfile(userId: string, db: Db = getDb(), at = new Date()): GetProfileResponse {
  const account = db.select().from(profiles).innerJoin(users, eq(users.id, profiles.userId)).where(eq(users.id, userId)).get();
  if (!account) throw new ApiError("RESOURCE_NOT_FOUND", "Profilo non trovato.");
  const explicitInterests = db.select({ tag: interests.tag }).from(interests).where(eq(interests.userId, userId)).orderBy(interests.tag).all().map(({ tag }) => tag);
  const suppressed = new Map(db.select().from(interestOverrides).where(eq(interestOverrides.userId, userId)).all().map((row) => [row.tag, row.suppressedAt]));
  const today = localDate(account.users.timezone, at);
  const source = db.select().from(answers).innerJoin(questions, eq(questions.id, answers.questionId))
    .where(and(eq(answers.userId, userId), eq(answers.status, "answered"), lte(answers.scheduledDate, today))).all();
  const inferred = new Map<InterestTag, InferredInterestDTO>();
  for (const { daily_question_answers: answer, daily_questions: catalog } of source) {
    const stamped = answer.revisedAt ?? answer.answeredAt;
    const ageDays = (Date.parse(today) - Date.parse(answer.scheduledDate)) / 86400000;
    const option = catalog.question.options.find((item) => item.optionId === answer.selectedOptionId);
    for (const { tag, delta } of option?.interestMappings ?? []) {
      if ((suppressed.get(tag) ?? "") >= stamped || delta === 0) continue;
      const previous = inferred.get(tag);
      inferred.set(tag, { tag, inferredWeight: Math.min(1, (previous?.inferredWeight ?? 0) + delta * Math.exp(-ageDays / 60)),
        boostedByDailyQuestion: answer.scheduledDate === today || (previous?.boostedByDailyQuestion ?? false),
        lastAnsweredAt: previous && previous.lastAnsweredAt > stamped ? previous.lastAnsweredAt : stamped });
    }
  }
  const explicit = new Set(explicitInterests);
  return {
    profile: { ...account.user_profiles, displayName: account.users.displayName },
    explicitInterests, inferredInterests: [...inferred.values()], suppressedTags: [...suppressed.keys()],
    effectiveWeights: INTEREST_TAGS.filter((tag) => explicit.has(tag) || inferred.has(tag) || suppressed.has(tag)).map((tag) => ({
      tag, weight: Math.min(1, (explicit.has(tag) ? 0.7 : 0) + (inferred.get(tag)?.inferredWeight ?? 0)),
      explicit: explicit.has(tag), boostedByDailyQuestion: inferred.get(tag)?.boostedByDailyQuestion ?? false, suppressed: suppressed.has(tag) && !inferred.has(tag),
    })),
    availabilities: db.select({ dayGroup: availabilities.dayGroup, timeSlot: availabilities.timeSlot })
      .from(availabilities).where(eq(availabilities.userId, userId)).all(),
  };
}
