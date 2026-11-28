import type { TaskState } from "./types";

export type StateAssignment =
  | { kind: "keep" }
  | { kind: "owner" }
  | { kind: "user"; userId: string };

export const OWNER_ASSIGNMENT_VALUE = "__task_owner__";

/** Undefined preserves assignment; null explicitly clears it for an ownerless task. */
export function resolveStateAssignee(
  state: TaskState,
  ownerUserId: string | null,
): string | null | undefined {
  if (state.assign_to_owner) return ownerUserId;
  return state.assign_to_user_id ?? undefined;
}
