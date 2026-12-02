import { ZodError } from "zod";
import {
  ConfirmProposalBodySchema,
  ConfirmProposalRequestSchema,
  ConfirmProposalResponseSchema,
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

    let rawOutcome: unknown;
    try {
      rawOutcome = await plannerProposalService.confirmProposal(
        actor.userId,
        confirmRequest,
      );
    } catch (error) {
      // Defensively reject previously persisted legacy person-targeted proposals
      // (`discoverable_person` / `request_connection`) whose snapshot fails strict
      // event-centered schema parsing inside the proposal store.
      if (error instanceof ZodError) {
        throw new ApiError(
          "PROPOSAL_STALE",
          "Questa proposta non è più supportata o aggiornata. Richiedi nuove proposte di attività.",
        );
      }
      throw error;
    }

    // Defensively verify that even an idempotent replay conforms strictly to
    // event-centered confirmation actions (`join_event` | `create_and_invite_event`).
    const validatedOutcome = ConfirmProposalResponseSchema.safeParse(rawOutcome);
    if (!validatedOutcome.success) {
      throw new ApiError(
        "PROPOSAL_STALE",
        "Questa proposta non è più supportata. Richiedi nuove proposte di attività.",
      );
    }

    return success(validatedOutcome.data);
  });
}
