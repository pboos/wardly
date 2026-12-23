import { resolveTaskType } from "./details";
import type { Task, TaskType } from "./types";

/** Stable sorting preserves the incoming newest-first order for equal ties. */
export function sortTasksByProgress<
  T extends Pick<Task, "type" | "state" | "is_starred"> & Partial<Pick<Task, "details">>,
>(
  tasks: T[],
  taskTypes: TaskType[],
): T[] {
  const types = new Map(taskTypes.map((type) => [type.type, type]));
  return tasks.map((task) => {
    const base = types.get(task.type);
    const type = base && resolveTaskType(base, task.details ?? null);
    const state = type?.states.find((state) => state.state === task.state);
    return { task, name: type?.name ?? task.type, progress: state?.progress_percentage ?? 0 };
  }).sort(
    (a, b) => Number(b.task.is_starred) - Number(a.task.is_starred) ||
      b.progress - a.progress || a.name.localeCompare(b.name),
  ).map(({ task }) => task);
}
