import { updateParticipation } from "@/services/events";
import { checkOrigin, handle, success } from "@/services/http";
import { requireSenior } from "@/services/session";

export const runtime = "nodejs";

export function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    checkOrigin(request);
    const actor = await requireSenior();
    return success(updateParticipation(actor.userId, (await context.params).id, "joined"));
  });
}
