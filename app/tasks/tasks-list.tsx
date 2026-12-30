"use client";
import { isDelegatedOwnedTask, isMyTask } from "@/lib/tasks/relationships";
import { isTaskHidden } from "@/lib/tasks/dates";
import { resolveStateAssignee } from "@/lib/tasks/assignment";
import { resolveTaskType } from "@/lib/tasks/details";
import type { Task, TaskType, WardMember, WardUser } from "@/lib/tasks/types";
import { findTaskState, findTaskType, getPreviousState } from "@/lib/tasks/utils";
import { sortTasksByProgress } from "@/lib/tasks/sort";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  changeTaskState as changeTaskStateAction,
  reopenTask as reopenTaskAction,
  saveTaskEdit as saveTaskEditAction,
  updateTaskAssignee as updateTaskAssigneeAction,
} from "./actions";
import { useAppMutation } from "@/lib/actions/use-app-mutation";
import { EditTaskModal } from "./edit-task-modal";
import { TaskRow } from "./task-row";
import styles from "./task-list.module.css";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { TaskGroups } from "./task-groups";
import { TaskListFooter } from "./task-list-footer";

async function checkSave(save: Promise<{ error: string } | { notice: string } | undefined>) {
  const result = await save;
  if (!result) return;
  if ("error" in result) throw new Error(result.error);
  toast.info(result.notice);
}

export function TasksList({
  initialTaskId,
  tasks,
  users,
  members,
  taskTypes,
  pastTasks,
  grouped,
  today,
  currentUserId,
  filter,
}: {
  initialTaskId?: string;
  tasks: Task[];
  users: WardUser[];
  members: WardMember[];
  taskTypes: TaskType[];
  pastTasks: Task[];
  grouped: boolean;
  today: string;
  currentUserId: string;
  filter: string;
}) {
  const { execute: changeTaskState } = useAppMutation(changeTaskStateAction);
  const { execute: reopenTask } = useAppMutation(reopenTaskAction);
  const { execute: updateTaskAssignee } = useAppMutation(
    updateTaskAssigneeAction,
  );
  const { execute: saveTaskEdit } = useAppMutation(saveTaskEditAction);
  const t = useTranslations("tasks.list");

  const router = useRouter();
  const [, start] = useTransition();

  const [localTasks, setLocalTasks] = useState<Task[]>(() => [...tasks, ...pastTasks]);
  const [prevTasks, setPrevTasks] = useState(tasks);
  const [prevPastTasks, setPrevPastTasks] = useState(pastTasks);
  if (tasks !== prevTasks || pastTasks !== prevPastTasks) {
    setPrevPastTasks(pastTasks);
    setPrevTasks(tasks);
    setLocalTasks([...tasks, ...pastTasks]);
  }

  const matchingTasks = useMemo(
    () => localTasks.filter((task) => {
      if (filter === "mine") return isMyTask(task, currentUserId);
      return filter === "all" || task.completed_at !== null || task.type === filter;
    }),
    [localTasks, filter, currentUserId],
  );

  const sortedTasks = useMemo(
    () => sortTasksByProgress(matchingTasks.filter((task) => !task.completed_at), taskTypes),
    [matchingTasks, taskTypes],
  );
  const localPastTasks = matchingTasks.filter((task) => task.completed_at).sort(
    (a, b) => (b.completed_at ?? "").localeCompare(a.completed_at ?? ""),
  );

  const memberItems = useMemo(
    () =>
      members.map((m) => ({
        value: m.id,
        label: `${m.first_name} ${m.last_name}`,
        exclusionTags: m.exclusionTags,
        birthYear: m.birthYear,
      })),
    [members],
  );
  const userItems = useMemo(
    () => users.map((u) => ({ value: u.id, label: u.name })),
    [users],
  );

  const [editTaskId, setEditTaskId] = useState<string | null>(initialTaskId ?? null);
  const editTask = editTaskId
    ? (localTasks.find((t) => t.id === editTaskId) ?? null)
    : null;

  function updateLocal(id: string, patch: Partial<Task>) {
    setLocalTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, ...patch } : t)),
    );
  }

  function runAction(fn: () => Promise<void>) {
    start(async () => {
      try {
        await fn();
      } catch (e) {
        router.refresh();
        toast.error(e instanceof Error ? e.message : t("actionFailed"), {
          action: { label: t("reload"), onClick: () => router.refresh() },
        });
      }
    });
  }

  function getMemberName(task: Task): string | null {
    if (!task.member_id) return null;
    const first = task.member_first_name ?? "";
    const last = task.member_last_name ?? "";
    const joined = `${first} ${last}`.trim();
    if (joined) return joined;
    return memberItems.find((m) => m.value === task.member_id)?.label ?? null;
  }

  function getTypeForTask(task: Task) {
    const baseType = findTaskType(taskTypes, task.type);
    return baseType ? resolveTaskType(baseType, task.details) : undefined;
  }

  function renderTasks(rows: Task[], grouped = false) {
    return (
      <ul className="min-w-0 divide-y divide-border">
        {rows.map((task) => (
          <TaskRow
            key={task.id}
            task={task}
            taskType={getTypeForTask(task)}
            memberName={getMemberName(task)}
            userItems={userItems}
            today={today}
            dimmed={filter === "mine" && isDelegatedOwnedTask(task, currentUserId)}
            past={task.completed_at !== null}
            grouped={grouped}
            onEdit={() => setEditTaskId(task.id)}
            onReopen={() => {
              const typeDef = getTypeForTask(task);
              const current = typeDef && findTaskState(typeDef, task.state);
              const state = typeDef && current?.state_group === "closed"
                ? getPreviousState(typeDef, task.state)?.state ?? task.state
                : task.state;
              const target = typeDef && findTaskState(typeDef, state);
              updateLocal(task.id, {
                completed_at: null,
                state,
                ...(target?.assign_to_owner && state !== task.state
                  ? { assigned_user_id: resolveStateAssignee(target, task.owner_user_id) }
                  : {}),
              });
              runAction(() => reopenTask(task.id));
            }}
            onAssign={(value) => {
              updateLocal(task.id, { assigned_user_id: value });
              runAction(() => updateTaskAssignee(task.id, value));
            }}
            onChangeState={(toState, isClosed, assignToUserId) => {
              updateLocal(task.id, {
                state: toState,
                completed_at: isClosed ? new Date().toISOString() : null,
                ...(assignToUserId !== undefined ? { assigned_user_id: assignToUserId } : {}),
              });
              runAction(() => checkSave(changeTaskState(task.id, toState)));
            }}
          />
        ))}
      </ul>
    );
  }

  const hiddenTasks = sortedTasks.filter((task) => isTaskHidden(task, today));
  const visibleTasks = sortedTasks.filter((task) => !isTaskHidden(task, today));

  return (
    <>
      <section aria-labelledby="active-tasks-title" className="min-w-0">
        <h2 id="active-tasks-title" className="mb-2 flex items-center gap-2 text-xs font-medium text-muted-foreground">
          {t("activeTasks")} <Badge variant="secondary">{visibleTasks.length}</Badge>
        </h2>
        {visibleTasks.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            {matchingTasks.length ? t("noVisibleTasks") : t("noTasks")}
          </p>
        ) : grouped ? (
          <TaskGroups tasks={visibleTasks} taskTypes={taskTypes} renderRows={(rows) => renderTasks(rows, true)} />
        ) : (
          <div className="overflow-hidden rounded-lg border">
            <div aria-hidden="true" className={cn(styles.header, "items-center border-b bg-muted/50 py-1 text-xs font-medium text-muted-foreground")}>
              <span /><span>{t("columns.task")}</span><span>{t("columns.status")}</span><span>{t("columns.assignee")}</span><span>{t("columns.due")}</span>
            </div>
            {renderTasks(visibleTasks)}
          </div>
        )}
      </section>
      <TaskListFooter
        hiddenCount={hiddenTasks.length}
        pastCount={localPastTasks.length}
        hiddenContent={renderTasks(hiddenTasks)}
        pastContent={renderTasks(localPastTasks)}
      />

      {editTask && (
        <EditTaskModal
          key={editTask.id}
          task={editTask}
          today={today}
          taskTypes={taskTypes}
          memberItems={memberItems}
          userItems={userItems}
          onClose={() => setEditTaskId(null)}
          onSave={(patch) => checkSave(saveTaskEdit(editTask.id, patch))}
        />
      )}
    </>
  );
}
