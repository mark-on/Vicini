import { eventDetail } from "@/services/events";
import { handle, success } from "@/services/http";
import { requireSenior } from "@/services/session";

export const runtime = "nodejs";

export function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => success({ event: eventDetail((await requireSenior()).userId, (await context.params).id) }));
}
