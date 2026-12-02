import { DailyQuestionTodayQuerySchema } from "@/contracts/daily-question";
import { todayQuestion } from "@/services/daily-question";
import { ApiError, handle, parse, success } from "@/services/http";
import { requireSenior } from "@/services/session";

export const runtime = "nodejs";

export function GET(request: Request) {
  return handle(async () => {
    const user = await requireSenior();
    const { dateOverride } = parse(DailyQuestionTodayQuerySchema, Object.fromEntries(new URL(request.url).searchParams));
    if (dateOverride && process.env.DEMO_MODE !== "true") throw new ApiError("VALIDATION_ERROR", "Data dimostrativa non disponibile.");
    return success(todayQuestion(user, dateOverride));
  });
}
