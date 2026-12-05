import { cn } from "@/lib/utils";
import type { Task } from "@/lib/tasks/types";
import { isTaskHidden, isTaskOverdue, taskDateLabel } from "@/lib/tasks/dates";

export function TaskDates({ task, today }: { task: Task; today: string }) {
  const overdue = isTaskOverdue(task, today);
  return (
    <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
      {task.due_date && (
        <span className={cn(overdue && "text-destructive")}>
          {overdue ? "Overdue" : "Due"} <time dateTime={task.due_date}>{taskDateLabel(task.due_date)}</time>
        </span>
      )}
      {isTaskHidden(task, today) && task.hide_until_date && (
        <span>Hidden until <time dateTime={task.hide_until_date}>{taskDateLabel(task.hide_until_date)}</time></span>
      )}
    </div>
  );
}
