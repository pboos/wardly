"use client";

import { useTranslations } from "next-intl";
import { useFormatDate } from "@/components/use-format-date";
import { cn } from "@/lib/utils";
import type { Task } from "@/lib/tasks/types";
import { isTaskHidden, isTaskOverdue } from "@/lib/tasks/dates";

export function TaskDates({ task, today }: { task: Task; today: string }) {
  const t = useTranslations("tasks.dates");
  const { calendar } = useFormatDate();
  const overdue = isTaskOverdue(task, today);
  return (
    <div className="flex flex-col items-end gap-0.5 text-[11px] leading-tight md:items-start text-muted-foreground">
      {task.due_date && (
        <span className={cn("whitespace-nowrap", overdue && "text-destructive")}>
          <time dateTime={task.due_date}>
            {t(overdue ? "overdue" : "due", { date: calendar(task.due_date) })}
          </time>
        </span>
      )}
      {isTaskHidden(task, today) && task.hide_until_date && (
        <time dateTime={task.hide_until_date}>{t("hiddenUntil", { date: calendar(task.hide_until_date) })}</time>
      )}
    </div>
  );
}
