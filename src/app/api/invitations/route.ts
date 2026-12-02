import { InvitationsListQuerySchema } from "@/contracts/social";
import { getDb } from "@/db/client";
import { handle, parse, success } from "@/services/http";
import { requireSenior } from "@/services/session";
import { invitationsFor } from "@/services/social";

export const runtime = "nodejs";

export function GET(request: Request) {
  return handle(async () => {
    const actor = await requireSenior();
    const { direction } = parse(InvitationsListQuerySchema, Object.fromEntries(new URL(request.url).searchParams));
    return success({ invitations: invitationsFor(getDb(), actor.userId, direction) });
  });
}
