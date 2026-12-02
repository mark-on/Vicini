import { RequestConnectionRequestSchema } from "@/contracts/social";
import { checkOrigin, handle, json, parse, success } from "@/services/http";
import { requireSenior } from "@/services/session";
import { requestConnection } from "@/services/social";

export const runtime = "nodejs";

export function POST(request: Request) {
  return handle(async () => {
    checkOrigin(request);
    const actor = await requireSenior();
    const data = parse(RequestConnectionRequestSchema, await json(request));
    return success(requestConnection(actor.userId, data.targetUserId), 201);
  });
}
