import type { Task } from "./types";

type EditableTask = Pick<Task,
  "member_id" | "assigned_user_id" | "owner_user_id" | "title" | "description" |
  "state" | "due_date" | "hide_until_date" | "details"
>;

export function taskEditValues(task: EditableTask) {
  return {
    memberId: task.member_id,
    assignedUserId: task.assigned_user_id,
    ownerUserId: task.owner_user_id,
    title: task.title,
    description: task.description,
    state: task.state,
    dueDate: task.due_date,
    hideUntilDate: task.hide_until_date,
    details: task.details,
  };
}

export type TaskEdit = ReturnType<typeof taskEditValues>;
export type TaskPatch = Partial<TaskEdit>;

export function changedTaskFields(initial: TaskEdit, draft: TaskEdit): TaskPatch {
  const keys = Object.keys(draft) as (keyof TaskEdit)[];
  return Object.fromEntries(keys
    .filter(key => key === "details"
      ? JSON.stringify(initial.details) !== JSON.stringify(draft.details)
      : initial[key] !== draft[key])
    .map(key => [key, draft[key]]));
}
