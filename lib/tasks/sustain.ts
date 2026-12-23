import type { SustainAudience, TaskType } from "./types";

export function isConfigurableSustainAudience(
  value: unknown,
): value is Exclude<SustainAudience, "stake"> {
  return value === "ward" || value === "quorum";
}

export function canConfigureSustain(type: TaskType): boolean {
  return (
    (type.type === "calling_aaronic" || type.type === "priesthood_aaronic") &&
    type.states.every((state) => state.id === undefined)
  );
}
