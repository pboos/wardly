import { cn } from "@/lib/utils";
import type { Task } from "@/lib/tasks/types";
import { isTaskHidden, isTaskOverdue, taskDateLabel } from "@/lib/tasks/dates";

export function TaskDates({ task, today }: { task: Task; today: string }) {
  function renderDate(date: string) {
    const full = taskDateLabel(date);
    const sameYear = date.slice(0, 4) === today.slice(0, 4);
    return <time dateTime={date} aria-label={full} title={full}>{sameYear ? full.replace(/ \d{4}$/, "") : full}</time>;
  }
  const overdue = isTaskOverdue(task, today);
  return (
    <div className="flex flex-col items-end gap-0.5 text-[11px] leading-tight md:items-start text-muted-foreground">
      {task.due_date && (
        <span className={cn(task.due_date.slice(0, 4) === today.slice(0, 4) && "whitespace-nowrap", overdue && "text-destructive")}>
          {overdue ? "Overdue" : "Due"} {renderDate(task.due_date)}
        </span>
      )}
      {isTaskHidden(task, today) && task.hide_until_date && (
        <span>Hidden until {renderDate(task.hide_until_date)}</span>
      )}
    </div>
  );
}
