import { CaregiverSummaryParamsSchema } from "@/contracts/caregiver";
import { caregiverSummary } from "@/services/caregiver";
import { handle, parse, success } from "@/services/http";
import { requireCaregiver } from "@/services/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(_request: Request, context: { params: Promise<{ seniorId: string }> }) {
  return handle(async () => {
    const caregiver = await requireCaregiver();
    const { seniorId } = parse(CaregiverSummaryParamsSchema, await context.params);
    return success(caregiverSummary(caregiver, seniorId));
  });
}
