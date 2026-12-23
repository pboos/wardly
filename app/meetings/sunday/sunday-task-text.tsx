import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { offices, type TaskDetails } from "@/lib/tasks/details";

export function SundayTaskText({
  task,
  text,
}: {
  task: {
    typeLabel?: string;
    stateLabel?: string;
    memberName: string | null;
    title: string | null;
    details: TaskDetails | null;
  };
  text?: ReactNode;
}) {
  const details = task.details;
  const welcome = details?.kind === "member_welcome";
  const label = welcome
    ? details.reason === "moved_in" ? "Moved in" : "Recent convert"
    : details?.kind === "priesthood_aaronic"
      ? `${offices.find(office => office.value === details.office)?.label ?? details.office} · ${details.ordinationYear}`
      : null;
  const memberName = task.memberName || (welcome ? task.title : null);
  return (
    <div className="flex min-w-0 flex-1 basis-64 flex-wrap items-center gap-x-2 gap-y-1 text-sm [overflow-wrap:anywhere]">
      <span className="font-medium">{task.typeLabel}</span>
      <Badge variant="secondary" className="h-auto min-h-5 max-w-full whitespace-normal">
        {task.stateLabel}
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
