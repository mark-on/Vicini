import { UpdateCaregiverGrantsRequestSchema } from "@/contracts/caregiver";
import { listCaregiverGrants, updateCaregiverGrants } from "@/services/caregiver";
import { checkOrigin, handle, json, parse, success } from "@/services/http";
import { requireSenior } from "@/services/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET() {
  return handle(async () => success(listCaregiverGrants((await requireSenior()).userId)));
}

export function PUT(request: Request) {
  return handle(async () => {
    checkOrigin(request);
    const senior = await requireSenior();
    const input = parse(UpdateCaregiverGrantsRequestSchema, await json(request));
    return success(updateCaregiverGrants(senior.userId, input));
  });
}
