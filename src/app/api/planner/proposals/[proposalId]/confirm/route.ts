import {
  ConfirmProposalBodySchema,
  ConfirmProposalRequestSchema,
} from "@/contracts/planner";
import { ApiError, checkOrigin, handle, parse, success } from "@/services/http";
import { plannerProposalService } from "@/services/planner-proposals";
import { requireSenior } from "@/services/session";

export const runtime = "nodejs";

async function parseConfirmBody(request: Request) {
  const raw = await request.text();
  if (!raw.trim()) {
    return {};
  }
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(raw) as unknown;
  } catch {
    throw new ApiError(
      "VALIDATION_ERROR",
      "Il contenuto della richiesta non è valido.",
    );
  }
  return parse(ConfirmProposalBodySchema, parsedJson);
}

export function POST(
  request: Request,
  context: { params: Promise<{ proposalId: string }> },
) {
  return handle(async () => {
    checkOrigin(request);
    const actor = await requireSenior();
    const { proposalId } = await context.params;
    const body = await parseConfirmBody(request);
    const confirmRequest = parse(ConfirmProposalRequestSchema, {
      proposalId,
      ...(body.stateFingerprint !== undefined
        ? { stateFingerprint: body.stateFingerprint }
        : {}),
    });
    const outcome = await plannerProposalService.confirmProposal(
      actor.userId,
      confirmRequest,
    );
    return success(outcome);
  });
}
