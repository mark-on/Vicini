import { plannerProposalService } from "../../src/services/planner-proposals";

async function main() {
  const proposalId = process.env.SMOKE_PROPOSAL_ID;
  if (!proposalId) throw new Error("Missing proposal ID");
  const result = await plannerProposalService.confirmProposal("usr_maria", { proposalId });
  console.log(JSON.stringify(result));

}
main().catch((error) => { console.error(error); process.exitCode = 1; });
