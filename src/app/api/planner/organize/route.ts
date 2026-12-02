import {
  OrganizationPlanDTOSchema,
  OrganizeRequestDTOSchema,
} from "@/contracts/planner";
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
    // Strict domain boundary: rejects unsupported objectives (including retired
    // `discover_people`) and unexpected arbitrary prompt fields with 400 VALIDATION_ERROR.
    const organizeRequest = parse(OrganizeRequestDTOSchema, await json(request));
    const envelope = buildPlanningEnvelope(actor.userId, organizeRequest);
    const result = await organizeFromEnvelope(envelope);
    const verifiedPlan = OrganizationPlanDTOSchema.parse(result.plan);
    if (result.persistableRecords.length > 0) {
      await plannerProposalService.savePendingProposals(
        result.persistableRecords,
      );
    }
    return success(verifiedPlan);
  });
}
