"use client";
import { isDelegatedOwnedTask, isMyTask } from "@/lib/tasks/relationships";
import { isTaskHidden } from "@/lib/tasks/dates";
import { updateTaskDates as updateTaskDatesAction } from "./date-actions";
import { resolveStateAssignee } from "@/lib/tasks/assignment";
import type { Task, TaskType, WardMember, WardUser } from "@/lib/tasks/types";
import { findTaskState, findTaskType, getPreviousState } from "@/lib/tasks/utils";
import { sortTasksByProgress } from "@/lib/tasks/sort";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import {
  changeTaskState as changeTaskStateAction,
  reopenTask as reopenTaskAction,
  updateTaskAssignee as updateTaskAssigneeAction,
  updateTaskDescription as updateTaskDescriptionAction,
  updateTaskMember as updateTaskMemberAction,
  updateTaskOwner as updateTaskOwnerAction,
  updateTaskTitle as updateTaskTitleAction,
} from "./actions";
import { useAppMutation } from "@/lib/actions/use-app-mutation";
import { EditTaskModal } from "./edit-task-modal";
import { TaskRow } from "./task-row";
import styles from "./task-list.module.css";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { TaskGroups } from "./task-groups";
import { TaskListFooter } from "./task-list-footer";
export function TasksList({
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
  const { execute: updateTaskOwner } = useAppMutation(updateTaskOwnerAction);
  const { execute: updateTaskDescription } = useAppMutation(
    updateTaskDescriptionAction,
  );
  const { execute: updateTaskMember } = useAppMutation(updateTaskMemberAction);
  const { execute: updateTaskTitle } = useAppMutation(updateTaskTitleAction);

  const { execute: updateTaskDates } = useAppMutation(updateTaskDatesAction);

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
      })),
    [members],
  );
  const userItems = useMemo(
    () => users.map((u) => ({ value: u.id, label: u.name })),
    [users],
  );

  const [editTaskId, setEditTaskId] = useState<string | null>(null);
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
        toast.error(e instanceof Error ? e.message : "Action failed.", {
          action: { label: "Reload", onClick: () => router.refresh() },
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

  function renderTasks(rows: Task[], grouped = false) {
    return (
      <ul className="min-w-0 divide-y divide-border">
        {rows.map((task) => (
          <TaskRow
            key={task.id}
            task={task}
            taskType={findTaskType(taskTypes, task.type)}
            memberName={getMemberName(task)}
            userItems={userItems}
            today={today}
            dimmed={filter === "mine" && isDelegatedOwnedTask(task, currentUserId)}
            past={task.completed_at !== null}
            grouped={grouped}
            onEdit={() => setEditTaskId(task.id)}
            onReopen={() => {
              const typeDef = findTaskType(taskTypes, task.type);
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
              runAction(() => changeTaskState(task.id, toState));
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
          Active tasks <Badge variant="secondary">{visibleTasks.length}</Badge>
        </h2>
        {visibleTasks.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            {matchingTasks.length ? "No visible tasks." : "No tasks yet."}
          </p>
        ) : grouped ? (
          <TaskGroups tasks={visibleTasks} taskTypes={taskTypes} renderRows={(rows) => renderTasks(rows, true)} />
        ) : (
          <div className="overflow-hidden rounded-lg border">
            <div aria-hidden="true" className={cn(styles.header, "items-center border-b bg-muted/50 py-1 text-xs font-medium text-muted-foreground")}>
              <span /><span>Task</span><span>Status</span><span>Assignee</span><span>Due</span>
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
          onSave={(draft) => {
            const id = editTask.id;
            const typeDef = findTaskType(taskTypes, editTask.type);
            const targetStateDef = typeDef
              ? findTaskState(typeDef, draft.state)
              : null;
            const isClosed = targetStateDef?.state_group === "closed";
            const stateAssignTo = targetStateDef
              ? resolveStateAssignee(targetStateDef, draft.ownerUserId) : undefined;

            const localPatch: Partial<Task> = {};
            const ops: Promise<void>[] = [];

            if (draft.title !== editTask.title) {
              localPatch.title = draft.title;
              ops.push(updateTaskTitle(id, draft.title));
            }
            if (draft.memberId !== editTask.member_id) {
              localPatch.member_id = draft.memberId;
              ops.push(updateTaskMember(id, draft.memberId));
            }
            if (draft.state !== editTask.state) {
              localPatch.state = draft.state;
              localPatch.completed_at = isClosed
                ? new Date().toISOString()
                : null;
              if (stateAssignTo !== undefined)
                localPatch.assigned_user_id = stateAssignTo;
              ops.push(changeTaskState(id, draft.state,
                draft.ownerUserId !== editTask.owner_user_id
                  ? { ownerUserId: draft.ownerUserId } : undefined));
            } else if (draft.assignedUserId !== editTask.assigned_user_id) {
              localPatch.assigned_user_id = draft.assignedUserId;
              ops.push(updateTaskAssignee(id, draft.assignedUserId));
            }
            if (draft.ownerUserId !== editTask.owner_user_id) {
              localPatch.owner_user_id = draft.ownerUserId;
              if (draft.state === editTask.state)
                ops.push(updateTaskOwner(id, draft.ownerUserId));
            }
            if (draft.dueDate !== editTask.due_date || draft.hideUntilDate !== editTask.hide_until_date) {
              const datePatch = {
                ...(draft.dueDate !== editTask.due_date ? { dueDate: draft.dueDate } : {}),
                ...(draft.hideUntilDate !== editTask.hide_until_date ? { hideUntilDate: draft.hideUntilDate } : {}),
              };
              if ("dueDate" in datePatch) localPatch.due_date = draft.dueDate;
              if ("hideUntilDate" in datePatch) localPatch.hide_until_date = draft.hideUntilDate;
              ops.push(updateTaskDates(id, datePatch));
            }
            if (draft.description !== editTask.description) {
              localPatch.description = draft.description;
              ops.push(updateTaskDescription(id, draft.description));
            }

            if (Object.keys(localPatch).length > 0) updateLocal(id, localPatch);
            setEditTaskId(null);

            if (ops.length === 0) return;
            start(async () => {
              try {
                await Promise.all(ops);
              } catch (e) {
                toast.error(
                  e instanceof Error ? e.message : "Failed to save task.",
                  {
                    action: {
                      label: "Reload",
                      onClick: () => router.refresh(),
                    },
                  },
                );
                router.refresh();
              }
            });
          }}
        />
      )}
    </>
  );
}
