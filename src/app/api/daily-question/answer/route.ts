import { DailyQuestionAnswerRequestSchema, DailyQuestionTodayQuerySchema } from "@/contracts/daily-question";
import { recordAnswer } from "@/services/daily-question";
import { ApiError, checkOrigin, handle, json, parse, success } from "@/services/http";
import { requireSenior } from "@/services/session";

export const runtime = "nodejs";

export function POST(request: Request) {
  return handle(async () => {
    checkOrigin(request);
    const user = await requireSenior();
    const { dateOverride } = parse(DailyQuestionTodayQuerySchema, Object.fromEntries(new URL(request.url).searchParams));
    if (dateOverride && process.env.DEMO_MODE !== "true") throw new ApiError("VALIDATION_ERROR", "Data dimostrativa non disponibile.");
    return success(recordAnswer(user, parse(DailyQuestionAnswerRequestSchema, await json(request)), dateOverride));
  });
}
