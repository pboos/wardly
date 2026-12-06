import type { Task } from "./types";

type TaskRelationship = Pick<Task, "owner_user_id" | "assigned_user_id">;

export function isMyTask(task: TaskRelationship, currentUserId: string): boolean {
  return task.assigned_user_id === currentUserId || task.owner_user_id === currentUserId;
}

export function isDelegatedOwnedTask(task: TaskRelationship, currentUserId: string): boolean {
  return task.owner_user_id === currentUserId
    && task.assigned_user_id !== null
    && task.assigned_user_id !== currentUserId;
}
