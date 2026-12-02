import { RespondConnectionRequestSchema } from "@/contracts/social";
import { checkOrigin, handle, json, parse, success } from "@/services/http";
import { requireSenior } from "@/services/session";
import { respondConnection } from "@/services/social";

export const runtime = "nodejs";

export function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    checkOrigin(request);
    const actor = await requireSenior();
    const data = parse(RespondConnectionRequestSchema, await json(request));
    return success(respondConnection(actor.userId, (await context.params).id, data.action));
  });
}
