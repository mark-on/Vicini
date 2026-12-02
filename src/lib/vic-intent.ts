import type { ObjectiveType } from "@/contracts";

function hasWord(text: string, pattern: string): boolean {
  const re = new RegExp(`(?:^|[^\\p{L}])${pattern}(?=$|[^\\p{L}])`, "iu");
  return re.test(text);
}

/**
 * Maps a free-form Italian user utterance to one of the closed-world
 * planner ObjectiveType values without ambiguous substring matches
 * (e.g. "attività vicine a me" -> discover_activities, never organize_neighbors_activity).
 */
export function inferObjectiveFromText(text: string): ObjectiveType {
  const normalized = text.trim().toLowerCase();
  if (!normalized) return "discover_activities";

  // 1. Maintaining existing relationships (check before group ref unless explicit organize/invite verb)
  const hasExplicitOrganizeVerb =
    hasWord(normalized, "organizz(?:a|o|iamo|are)") ||
    hasWord(normalized, "invit(?:a|o|iamo|are)") ||
    hasWord(normalized, "prepariamo") ||
    /(?:^|[^\p{L}])cre(?:a|iamo|are)\s+(?:un|una|un'|uno)?\s*(?:evento|attivit[àa]|incontro|gruppo)(?=$|[^\p{L}])/iu.test(
      normalized,
    );

  const hasMaintainIntent =
    /(?:^|[^\p{L}])(?:mant(?:ieni|engo|enere)\s+i?\s*contatt[io]|tenersi\s+in\s+contatto|risentire|rivedere|coltivare\s+i?\s*rapport[io]|sentire\s+i\s+miei)(?=$|[^\p{L}])/iu.test(
      normalized,
    );
  if (hasMaintainIntent && !hasExplicitOrganizeVerb) {
    return "maintain_relationships";
  }

  // 2. Explicit organization with existing neighbors / group planning
  const hasNeighborGroupRef =
    /(?:^|[^\p{L}])(?:con\s+i\s+miei\s+vicini|con\s+i\s+vicini|per\s+i\s+miei\s+vicini|per\s+i\s+vicini|ai\s+miei\s+vicini|ai\s+vicini|insieme\s+ai\s+vicini|tra\s+vicini|con\s+le\s+mie\s+conoscenze|attivit[àa]\s+di\s+gruppo)(?=$|[^\p{L}])/iu.test(
      normalized,
    );

  if (hasExplicitOrganizeVerb || hasNeighborGroupRef) {
    return "organize_neighbors_activity";
  }

  // 3. Meeting new people specifically through a shared hobby or activity
  const hasHobbyPhrase =
    /(?:^|[^\p{L}])(?:nuov[oi]\s+hobby|hobby\s+e\s+conoscenze|tramite\s+un['’]?\s*attivit[àa]|attraverso\s+un['’]?\s*attivit[àa]|attivit[àa]\s+per\s+conoscere)(?=$|[^\p{L}])/iu.test(
      normalized,
    );
  if (hasHobbyPhrase) {
    return "meet_new_people_via_activity";
  }

  // 4. Discovering new people (must come BEFORE nearby activities so "persone vicine a me" -> discover_people)
  const hasPeopleIntent =
    hasWord(normalized, "person[ae]") ||
    hasWord(normalized, "gente") ||
    hasWord(normalized, "qualcuno") ||
    hasWord(normalized, "amicizi[ae]") ||
    hasWord(normalized, "amic[oi]") ||
    /(?:^|[^\p{L}])(?:nuov[ei]\s+conoscenz[ae]|fare\s+conoscenza|conoscere\s+(?:qualcuno|nuov[aei]|gente|persone)|incontrare\s+persone)(?=$|[^\p{L}])/iu.test(
      normalized,
    );
  if (hasPeopleIntent) {
    return "discover_people";
  }

  // 5. Default & explicit nearby activity discovery (e.g. "Trova attività vicine a me")
  return "discover_activities";
}
