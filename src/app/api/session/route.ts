import { handle, success } from "@/services/http";
import { getSession } from "@/services/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET() {
  return handle(async () => success(await getSession()));
}
