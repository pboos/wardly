"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { taskTypeName } from "@/lib/tasks/labels";
import type { Task, TaskType } from "@/lib/tasks/types";
import { groupTasks } from "@/lib/tasks/grouping";
import { TaskGroupSection } from "./task-group-section";

export function TaskGroups({ tasks, taskTypes, renderRows }: {
  tasks: Task[];
  taskTypes: TaskType[];
  renderRows: (tasks: Task[]) => ReactNode;
}) {
  const t = useTranslations();
  return (
    <div className="grid min-w-0 grid-cols-1 items-start gap-3 lg:grid-cols-2">
      {groupTasks(tasks, taskTypes, (type) => taskTypeName(type, t)).map((group) => (
        <TaskGroupSection key={`${group.starred ? "starred" : "type"}:${group.key}`} group={group}>
          {renderRows(group.tasks)}
        </TaskGroupSection>
      ))}
    </div>
  );
}
