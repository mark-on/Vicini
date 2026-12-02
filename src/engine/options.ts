import type { CandidateOption, ServerHydrationTarget } from "../contracts/planner";
import type { Evidence } from "./interest";

type Unranked<C> = C extends CandidateOption ? Omit<C, "optionToken" | "engineRank" | "evidence"> : never;

export type Option = {
  candidate: Unranked<CandidateOption>;
  evidence: Evidence[];
  target: ServerHydrationTarget;
};

export function rankOptions(options: Option[]) {
  const remaining = [...options].sort((a, b) => b.candidate.engineScore - a.candidate.engineScore);
  const chosen: Option[] = [];
  const types = new Set<string>();
  while (remaining.length && chosen.length < 8) {
    const key = ({ candidate }: Option) => `${candidate.noveltyBucket}:${candidate.categoryTag}:${candidate.timeWindowCode}`;
    const distinct = remaining.findIndex((entry) => !types.has(key(entry)));
    if (distinct < 0 && chosen.some((entry) => entry.candidate.optionType === "neighbor_activity_bundle")) break;
    const [option] = remaining.splice(Math.max(0, distinct), 1);
    if (!option) break;
    chosen.push(option);
    types.add(key(option));
  }
  const pseudonymMap: Record<string, ServerHydrationTarget> = {};
  const feasibleOptions: CandidateOption[] = chosen.map((option, index) => {
    const optionToken = `opt_${index + 1}`;
    pseudonymMap[optionToken] = option.target;
    return {
      ...option.candidate, optionToken, engineRank: index + 1,
      evidence: option.evidence.map((entry, i) => ({ ...entry, evidenceId: `ev_${String(index * 10 + i + 1).padStart(2, "0")}` })),
    };
  });
  return { feasibleOptions, pseudonymMap };
}
