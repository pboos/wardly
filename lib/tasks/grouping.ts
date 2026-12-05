import type { Task, TaskType } from "./types";

export type TaskGroup = {
  key: string;
  name: string;
  tasks: Task[];
  starred: boolean;
};

export function groupTasks(sortedTasks: Task[], taskTypes: TaskType[]): TaskGroup[] {
  const names = new Map(taskTypes.map((type) => [type.type, type.name]));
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
