import type { Task, TaskType } from "./types";

export type TaskGroup = {
  key: string;
  name: string;
  tasks: Task[];
  starred: boolean;
};

/** Groups tasks by type, sorted by `typeName` (defaults to the stored name). */
export function groupTasks(
  sortedTasks: Task[],
  taskTypes: TaskType[],
  typeName: (type: TaskType) => string = (type) => type.name,
): TaskGroup[] {
  const names = new Map(taskTypes.map((type) => [type.type, typeName(type)]));
  const byType = new Map<string, TaskGroup>();
  const starred: TaskGroup = { key: "starred", name: "Starred", tasks: [], starred: true };

  for (const task of sortedTasks) {
    if (task.is_starred) {
      starred.tasks.push(task);
      continue;
    }
    let group = byType.get(task.type);
    if (!group) {
      group = { key: task.type, name: names.get(task.type) ?? task.type, tasks: [], starred: false };
      byType.set(task.type, group);
    }
    group.tasks.push(task);
  }

  const groups = [...byType.values()].sort((a, b) => a.name.localeCompare(b.name));
  if (starred.tasks.length) groups.unshift(starred);
  return groups;
}
