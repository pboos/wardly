import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import type { TaskDetails } from "@/lib/tasks/details";
import { taskStateLabel, taskTypeName } from "@/lib/tasks/labels";
import type { TaskType } from "@/lib/tasks/types";

export function SundayTaskText({
  task,
  text,
}: {
  task: {
    typeLabel?: string;
    stateLabel?: string;
    labelType?: TaskType;
    state?: string;
    memberName: string | null;
    title: string | null;
    details: TaskDetails | null;
  };
  text?: ReactNode;
}) {
  const t = useTranslations();
  const details = task.details;
  const welcome = details?.kind === "member_welcome";
  const label = welcome
    ? t(`sundayMeetings.welcomeReasons.${details.reason}`)
    : details?.kind === "priesthood_aaronic"
      ? `${t(`tasks.details.offices.${details.office}`)} · ${details.ordinationYear}`
      : null;
  const typeLabel = task.labelType ? taskTypeName(task.labelType, t) : task.typeLabel;
  const stateLabel =
    task.labelType && task.state
      ? taskStateLabel(task.labelType, task.state, t)
      : task.stateLabel;
  const memberName = task.memberName || (welcome ? task.title : null);
  return (
    <div className="flex min-w-0 flex-1 basis-64 flex-wrap items-center gap-x-2 gap-y-1 text-sm [overflow-wrap:anywhere]">
      <span className="font-medium">{typeLabel}</span>
      <Badge variant="secondary" className="h-auto min-h-5 max-w-full whitespace-normal">
        {stateLabel}
      </Badge>
      {memberName && <span>{memberName}</span>}
      {label && <span className="text-muted-foreground">{label}</span>}
      {text ??
        (!welcome && task.title && (
          <span className="whitespace-pre-wrap text-muted-foreground">
            {task.title}
          </span>
        ))}
    </div>
  );
}
