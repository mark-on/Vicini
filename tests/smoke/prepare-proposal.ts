import { buildPlanningEnvelope } from "../../src/engine";
import { plannerProposalService } from "../../src/services/planner-proposals";
import type { PersistableProposalRecord } from "../../src/contracts/planner";

async function main() {
  const envelope = buildPlanningEnvelope("usr_maria", {
    objective: { objectiveType: "organize_neighbors_activity", maxSelections: 1, preferredDayGroup: "any", strictTimeConstraint: false },
    neighborConnectionIds: ["usr_anna", "usr_giuseppe"],
  });
  const target = Object.values(envelope.pseudonymMap).find((option) => option.targetType === "neighbor_activity_draft");
  if (target?.targetType !== "neighbor_activity_draft") throw new Error("No feasible group");
  const { venueId, title, description, categoryTag, startsAt, endsAt, maxParticipants, accessibilityTags } = target.activityDraft;
  const record: PersistableProposalRecord = {
    proposalId: "prop_smoke",
    envelopeId: envelope.envelopeId, ownerUserId: "usr_maria", objectiveType: "organize_neighbors_activity",
    proposalType: "neighbor_activity_draft", requiresConfirmationAction: "create_and_invite_event",
    stateFingerprint: envelope.stateFingerprint, createdAt: envelope.createdAt, expiresAt: envelope.expiresAt,
    authoritativeTarget: {
      action: "create_and_invite_event", venueId, title, description, categoryTag, startsAt, endsAt,
      maxParticipants, accessibilityTags, timeWindowCode: target.timeWindowCode, participantSnapshots: target.participantRevalidationSnapshots,
    },
  };
  await plannerProposalService.savePendingProposals([record]);
  console.log(record.proposalId);

}
main().catch((error) => { console.error(error); process.exitCode = 1; });
