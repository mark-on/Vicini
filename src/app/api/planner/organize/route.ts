import { OrganizeRequestDTOSchema } from "@/contracts/planner";
import { buildPlanningEnvelope } from "@/engine";
import { organizeFromEnvelope } from "@/planner";
import { checkOrigin, handle, json, parse, success } from "@/services/http";
import { plannerProposalService } from "@/services/planner-proposals";
import { requireSenior } from "@/services/session";

export const runtime = "nodejs";

export function POST(request: Request) {
  return handle(async () => {
    checkOrigin(request);
    const actor = await requireSenior();
    const organizeRequest = parse(OrganizeRequestDTOSchema, await json(request));
    const envelope = buildPlanningEnvelope(actor.userId, organizeRequest);
    const result = await organizeFromEnvelope(envelope);
    if (result.persistableRecords.length > 0) {
      await plannerProposalService.savePendingProposals(
        result.persistableRecords,
      );
    }
    return success(result.plan);
  });
}
