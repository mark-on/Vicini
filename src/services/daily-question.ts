import { and, eq, lt } from "drizzle-orm";
import type { DailyQuestionAnswerRequest, DailyQuestionAnswerResponse, DailyQuestionTodayResponse } from "../contracts/daily-question";
import type { SessionUserDTO } from "../contracts/session";
import { getDb, type Db } from "../db/client";
import { answers, questions } from "../db/schema";
import { ApiError } from "./http";
import { localDate } from "../domain/profile";

function calendarDate(date: string) {
  const instant = new Date(`${date}T00:00:00.000Z`);
  if (!Number.isFinite(instant.getTime()) || instant.toISOString().slice(0, 10) !== date) {
    throw new ApiError("VALIDATION_ERROR", "La data della domanda non è valida.");
  }
  return date;
}

function selection(db: Db, actor: SessionUserDTO, date: string): DailyQuestionTodayResponse {
  const current = db.select().from(answers).where(and(eq(answers.userId, actor.userId), eq(answers.scheduledDate, date))).get();
  if (current) {
    const catalog = db.select().from(questions).where(eq(questions.id, current.questionId)).get();
    return { scheduledDate: date, timezone: actor.timezone, status: current.status, question: catalog?.question ?? null,
      selectedOptionId: current.selectedOptionId, canReviseToday: true };
  }
  const cooled = new Set(db.select().from(answers).where(and(eq(answers.userId, actor.userId), lt(answers.scheduledDate, date))).all()
    .filter((answer) => (Date.parse(date) - Date.parse(answer.scheduledDate)) / 86400000 < (answer.status === "answered" ? 30 : 14))
    .map((answer) => answer.questionId));
  const alternatives = db.select().from(questions).where(eq(questions.isActive, true)).orderBy(questions.id).all().filter((q) => !cooled.has(q.id));
  const index = Math.floor(Date.parse(date) / 86400000) + [...actor.userId].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  const question = alternatives.length ? alternatives[((index % alternatives.length) + alternatives.length) % alternatives.length]?.question ?? null : null;
  return { scheduledDate: date, timezone: actor.timezone, status: question ? "pending" : "exhausted", question, selectedOptionId: null, canReviseToday: false };
}

export function todayQuestion(actor: SessionUserDTO, override?: string) {
  return selection(getDb(), actor, override ? calendarDate(override) : localDate(actor.timezone));
}

export function recordAnswer(actor: SessionUserDTO, input: DailyQuestionAnswerRequest, override?: string): DailyQuestionAnswerResponse {
  return getDb().transaction((tx) => {
    const now = new Date();
    const expected = override ? calendarDate(override) : localDate(actor.timezone, now);
    if (input.scheduledDate < expected) throw new ApiError("PAST_DATE_IMMUTABLE", "Puoi cambiare solo la risposta di oggi.");
    if (input.scheduledDate !== expected) throw new ApiError("VALIDATION_ERROR", "La data della domanda non coincide con oggi.");
    const current = selection(tx, actor, expected);
    const question = current.question;
    if (!question || question.id !== input.questionId) throw new ApiError("VALIDATION_ERROR", "Questa non è la domanda assegnata.");
    const optionId = input.selectedOptionId ?? null;
    const option = question.options.find((item) => item.optionId === optionId);
    if (input.status === "answered" && !option) throw new ApiError("VALIDATION_ERROR", "Questa risposta non appartiene alla domanda.");
    const replay = current.status === input.status && current.selectedOptionId === optionId;
    const revision = current.status !== "pending" && !replay;
    if (revision && !input.allowRevision) throw new ApiError("ALREADY_ANSWERED_TODAY", "Hai già risposto oggi.");
    const affectedInterests = [...new Set([...(option?.interestMappings ?? []),
      ...(question.options.find((entry) => entry.optionId === current.selectedOptionId)?.interestMappings ?? [])].map(({ tag }) => tag))];
    if (!replay) {
      const row = { userId: actor.userId, scheduledDate: expected, questionId: question.id, status: input.status,
        selectedOptionId: optionId, answeredAt: now.toISOString() };
      if (!revision) tx.insert(answers).values(row).run();
      else {
        const where = and(eq(answers.userId, actor.userId), eq(answers.scheduledDate, expected));
        const count = tx.select({ count: answers.revisionCount }).from(answers).where(where).get()?.count ?? 0;
        tx.update(answers).set({ status: input.status, selectedOptionId: optionId, previousOptionId: current.selectedOptionId,
          revisionCount: count + 1, revisedAt: now.toISOString() }).where(where).run();
      }
    }
    return { recorded: true, idempotentReplay: replay, revisionApplied: revision, status: input.status, affectedInterests };
  }, { behavior: "immediate" });
}
