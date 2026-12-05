"use client";
import { IconChevronRight } from "@tabler/icons-react";
import { isTaskHidden } from "@/lib/tasks/dates";
import { TaskDates } from "./task-dates";
import { updateTaskDates as updateTaskDatesAction } from "./date-actions";
import { resolveStateAssignee } from "@/lib/tasks/assignment";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { Task, TaskType, WardMember, WardUser } from "@/lib/tasks/types";
import { findTaskState, findTaskType } from "@/lib/tasks/utils";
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
import { AssigneeCell } from "./assignee-cell";
import { EditTaskModal } from "./edit-task-modal";
import { MemberTitleCell } from "./member-title-cell";
import { StatusCell } from "./status-cell";
import { TaskActions } from "./task-actions";
import { TaskStarButton } from "./task-star-button";
import { TypeBadge } from "./type-badge";
export function TasksList({
  tasks,
  users,
  members,
  taskTypes,
  past,
  today,
}: {
  tasks: Task[];
  users: WardUser[];
  members: WardMember[];
  taskTypes: TaskType[];
  past: boolean;
  today: string;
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

  const [localTasks, setLocalTasks] = useState<Task[]>(tasks);
  const [prevTasks, setPrevTasks] = useState(tasks);
  if (tasks !== prevTasks) {
    setPrevTasks(tasks);
    setLocalTasks(tasks);
  }

  const sortedTasks = useMemo(
    () => (past ? localTasks : sortTasksByProgress(localTasks, taskTypes)),
    [localTasks, taskTypes, past],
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

  function renderTasks(rows: Task[]) {
    return rows.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">
          {past ? "No past tasks." : localTasks.length ? "No visible tasks." : "No tasks yet."}
        </p>
      ) : (
        <>
          <div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10"></TableHead>
                  <TableHead className="w-16">
                    <span className="sr-only">Task type</span>
                  </TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead className="w-28">Assignee</TableHead>
                  <TableHead className="w-10" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((task) => {
                  const typeDef = findTaskType(taskTypes, task.type);
                  const memberName = getMemberName(task);

                  return (
                    <TableRow
                      key={task.id}
                      className="cursor-pointer"
                      onClick={() => setEditTaskId(task.id)}
                    >
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <StatusCell
                          task={task}
                          taskTypes={taskTypes}
                          onChangeState={(
                            toState,
                            isClosed,
                            assignToUserId,
                          ) => {
                            updateLocal(task.id, {
                              state: toState,
                              completed_at: isClosed
                                ? new Date().toISOString()
                                : null,
                              ...(assignToUserId !== undefined
                                ? { assigned_user_id: assignToUserId }
                                : {}),
                            });
                            runAction(() => changeTaskState(task.id, toState));
                          }}
                        />
                      </TableCell>
                      <TableCell>
                        <TypeBadge taskType={typeDef} />
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          {!past && (
                            <TaskStarButton
                              taskId={task.id}
                              taskName={
                                memberName || task.title || typeDef?.name || task.type
                              }
                              starred={task.is_starred}
                            />
                          )}
                          <MemberTitleCell
                            title={task.title}
                            showTitle={
                              typeDef?.configuration.showTaskTitle ?? true
                            }
                            memberName={memberName}
                          />
                        </div>
                        <TaskDates task={task} today={today} />
                      </TableCell>
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <AssigneeCell
                          task={task}
                          userItems={userItems}
                          onUpdate={(v) => {
                            updateLocal(task.id, { assigned_user_id: v });
                            runAction(() => updateTaskAssignee(task.id, v));
                          }}
                        />
                      </TableCell>
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <TaskActions
                          task={task}
                          past={past}
                          onEdit={() => setEditTaskId(task.id)}
                          onReopen={() => {
                            updateLocal(task.id, { completed_at: null });
                            runAction(() => reopenTask(task.id));
                          }}
                        />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </>
      );
  }

  const hiddenTasks = past ? [] : sortedTasks.filter((task) => isTaskHidden(task, today));
  const visibleTasks = past ? sortedTasks : sortedTasks.filter((task) => !isTaskHidden(task, today));

  return (
    <>
      {renderTasks(visibleTasks)}
      {hiddenTasks.length > 0 && (
        <details className="group/hidden rounded-lg border border-border">
          <summary className="flex cursor-pointer items-center justify-between gap-2 px-4 py-3 text-sm font-medium">
            <span className="flex items-center gap-2"><IconChevronRight className="size-4 transition-transform group-open/hidden:rotate-90" aria-hidden="true" />Hidden</span>
            <span className="text-muted-foreground">{hiddenTasks.length}</span>
          </summary>
          <div className="border-t border-border p-3">{renderTasks(hiddenTasks)}</div>
        </details>
      )}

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
