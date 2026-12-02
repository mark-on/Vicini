import type { UserSocialObjective } from "../contracts/planner";
import { NEIGHBORHOOD_ADJACENCY, type Neighborhood, type TimeWindowCode } from "../contracts/taxonomy";
import type { AvailabilitySlotDTO } from "../contracts/profile";

export function proximity(home: Neighborhood, destination: Neighborhood) {
  if (home === destination) return "same_zone";
  return NEIGHBORHOOD_ADJACENCY[home].includes(destination) ? "adjacent_zone" : "other_zone";
}

export function allowedTime(window: TimeWindowCode, objective: UserSocialObjective, slots: AvailabilitySlotDTO[]) {
  if (!objective.strictTimeConstraint) return true;
  return (objective.preferredDayGroup === "any" || window.startsWith(objective.preferredDayGroup + "_")) &&
    (!slots.length || slots.some((slot) => window === `${slot.dayGroup}_${slot.timeSlot}`));
}

export function declaredSlot(window: TimeWindowCode, slots: AvailabilitySlotDTO[]) {
  return slots.some((slot) => window === `${slot.dayGroup}_${slot.timeSlot}`);
}
