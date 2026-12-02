import { handle, success } from "@/services/http";
import { requireSenior } from "@/services/session";
import { listConnections } from "@/services/social";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET() {
  return handle(async () => success(listConnections((await requireSenior()).userId)));
}
