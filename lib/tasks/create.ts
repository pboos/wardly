import type { Prisma } from "@/generated/prisma/client";
import type { TaskDetails } from "./details";
import { loadTaskTypes } from "./loader";
import { findTaskType } from "./utils";
import { checkUser, taskContent } from "./transition";

export type NewTask = {
  type: string;
  title?: string | null;
  memberId?: string | null;
  assignedUserId?: string | null;
  description?: string | null;
  details?: TaskDetails | null;
};

export async function createWardTask(
  tx: Prisma.TransactionClient,
  wardId: string,
  input: NewTask,
) {
  const type = findTaskType(await loadTaskTypes(wardId, tx), input.type);
  if (!type) throw new Error(`Unknown task type "${input.type}".`);
  if (!type.enabled) throw new Error(`Task type "${input.type}" is disabled.`);
  const initial = type.states[0];
  if (!initial) throw new Error(`Task type "${input.type}" has no states.`);
  const content = await taskContent(tx, wardId, type, {
    memberId: input.memberId ?? null,
    title: input.title ?? null,
    details: input.details ?? null,
  });
  const assignedUserId = input.assignedUserId || null;
  await checkUser(tx, wardId, assignedUserId, "assignee");
  return tx.task.create({
    data: {
      ward_id: wardId,
      type: input.type,
      state: initial.state,
      ...content,
      description: input.description?.trim() || null,
      assigned_user_id: assignedUserId,
      owner_user_id: assignedUserId,
      duration_minutes: type.configuration.durationMinutes ?? null,
      completed_at:
        initial.state_group === "closed" ? new Date().toISOString() : null,
    },
  });
}
