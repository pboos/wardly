"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { groupLabel, organisationLabel, quorumLabel, type Translator } from "@/lib/callings/labels";
import type { TaskDetails } from "@/lib/tasks/details";
import { taskTypeName } from "@/lib/tasks/labels";
import type { Task, TaskType } from "@/lib/tasks/types";
import { cn } from "@/lib/utils";
import { AssigneeCell } from "./assignee-cell";
import { MemberTitleCell } from "./member-title-cell";
import { StatePicker } from "./state-picker";
import { TaskActions } from "./task-actions";
import { TaskDates } from "./task-dates";
import { TaskStarButton } from "./task-star-button";
import { TaskTypeIcon } from "./task-type-icon";
import styles from "./task-list.module.css";

type TaskRowProps = {
  task: Task;
  taskType: TaskType | undefined;
  memberName: string | null;
  userItems: { value: string; label: string }[];
  today: string;
  dimmed: boolean;
  past: boolean;
  grouped: boolean;
  onEdit: () => void;
  onReopen: () => void;
  onAssign: (id: string | null) => void;
  onChangeState: (
    toState: string,
    isClosed: boolean,
    assignToUserId: string | null | undefined,
  ) => void;
};

function detailsSummary(details: TaskDetails | null, t: (key: string) => string, tRoot: Translator) {
  if (!details) return null;
  if (details.kind === "calling") {
    const organisation = organisationLabel(details.organisation, tRoot);
    const quorum = details.quorum && quorumLabel(details.quorum, tRoot);
    const ageGroup = details.ageGroup && groupLabel(details.ageGroup, tRoot);
    return [organisation, quorum, ageGroup].filter(Boolean).join(" · ");
  }
  if (details.kind === "priesthood_aaronic") {
    return [t(`details.offices.${details.office}`), details.ordinationYear, details.firstConferral ? t("row.firstConferral") : null]
      .filter(Boolean).join(" · ");
  }
  return t(`details.welcomeReasons.${details.reason}`);
}

export function TaskRow({
  task, taskType, memberName, userItems, today, dimmed, past, grouped,
  onEdit, onReopen, onAssign, onChangeState,
}: TaskRowProps) {
  const t = useTranslations("tasks");
  const tRoot = useTranslations();
  const typeName = taskType ? taskTypeName(taskType, tRoot) : task.type;
  const taskName = memberName || task.title || typeName;
  const summary = detailsSummary(task.details, t, tRoot as Translator);
  const status = taskType ? (
    <StatePicker
      typeDef={taskType}
      value={task.state}
      ownerUserId={task.owner_user_id}
      buttonVariant="ghost"
      buttonClassName="h-auto min-h-11 min-w-11 w-fit max-w-full justify-start px-2 text-xs"
      onSelect={onChangeState}
    />
  ) : <span className="text-xs text-muted-foreground">{task.state}</span>;

  return (
    <li className={cn(styles.row, !grouped && styles.compact, "min-w-0 hover:bg-muted/30", dimmed && "opacity-50")}>
      {!past && (
        <div className={styles.star}>
          <TaskStarButton
            taskId={task.id}
            taskName={taskName}
            starred={task.is_starred}
            className={cn("min-h-10", task.is_starred ? "text-primary" : "text-muted-foreground")}
          />
        </div>
      )}
      <Button
        type="button"
        variant="ghost"
        className={cn(styles.name, "h-auto min-h-6 min-w-0 justify-start gap-1.5 px-0 py-0.5 text-left whitespace-normal")}
        aria-label={t("row.edit", { name: taskName })}
        title={typeName}
        onClick={onEdit}
      >
        <span className="flex h-5 shrink-0 items-center self-start text-primary"><TaskTypeIcon type={task.type} /></span>
        <span className="min-w-0 [overflow-wrap:anywhere]">
          <MemberTitleCell
            title={task.title}
            showTitle={task.type === "member_welcome" ? !memberName : taskType?.configuration.showTaskTitle ?? true}
            memberName={memberName}
          />
          {summary && <span className="block text-xs text-muted-foreground">{summary}</span>}
        </span>
      </Button>
      <div className={cn(styles.status, "min-w-0 max-w-full")}>{status}</div>
      <div className={cn(styles.assignee, "min-w-0")}>
        <AssigneeCell task={task} userItems={userItems} onUpdate={onAssign} showName={!grouped} />
      </div>
      <div className={cn(styles.due, "min-w-0 text-right md:text-left")}>
        <TaskDates task={task} today={today} />
      </div>
      <div className={styles.actions}>
        <TaskActions task={task} past={past} onEdit={onEdit} onReopen={onReopen} />
      </div>
    </li>
  );
}
