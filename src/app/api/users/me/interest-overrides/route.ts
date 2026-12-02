import { InterestOverrideRequestSchema } from "@/contracts/profile";
import { checkOrigin, handle, json, parse, success } from "@/services/http";
import { overrideInterest } from "@/services/profile";
import { requireSenior } from "@/services/session";

export const runtime = "nodejs";

export function POST(request: Request) {
  return handle(async () => {
    checkOrigin(request);
    const user = await requireSenior();
    return success(overrideInterest(user.userId, parse(InterestOverrideRequestSchema, await json(request))));
  });
}
