import type { GetProfileResponse } from "../contracts/profile";
import type { EvidenceItemDTO } from "../contracts/planner";
import type { InterestTag } from "../contracts/taxonomy";

export type Evidence = EvidenceItemDTO extends infer E ? E extends EvidenceItemDTO ? Omit<E, "evidenceId"> : never : never;

export function interestSignals(profile: GetProfileResponse, tag: InterestTag) {
  const weight = profile.effectiveWeights.find((item) => item.tag === tag);
  const evidence: Evidence[] = [];
  if (weight?.explicit) evidence.push({ factCode: "EXPLICIT_INTEREST_MATCH", factDetail: { interestTag: tag } });
  if (weight?.boostedByDailyQuestion) evidence.push({ factCode: "DAILY_QUESTION_ALIGNMENT", factDetail: { interestTag: tag, daysAgo: 0 } });
  return { score: weight?.weight ?? 0, evidence, recent: weight?.boostedByDailyQuestion ?? false };
}
