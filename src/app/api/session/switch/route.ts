import { SwitchSessionRequestSchema } from "@/contracts/session";
import { checkOrigin, handle, json, parse, success } from "@/services/http";
import { switchSession } from "@/services/session";

export const runtime = "nodejs";

export function POST(request: Request) {
  return handle(async () => {
    checkOrigin(request);
    const { userId } = parse(SwitchSessionRequestSchema, await json(request));
    return success(await switchSession(userId, new URL(process.env.APP_ORIGIN || request.url).protocol === "https:"));
  });
}
