"use client";
import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import type { Task, TaskType } from "@/lib/tasks/types";
import { findTaskType } from "@/lib/tasks/utils";
import { useState } from "react";
import { StatePicker } from "./state-picker";
import { TaskDateFields } from "./task-date-fields";
import { parseTaskDate, resolveHideUntil, taskDateLabel } from "@/lib/tasks/dates";
import { TypeBadge } from "./type-badge";
type Item = import("@/lib/members/choices").MemberChoice;
export function EditTaskModal({
  task,
  taskTypes,
  memberItems,
  userItems,
  onClose,
  onSave,
  today,
}: {
  task: Task;
  taskTypes: TaskType[];
  memberItems: Item[];
  userItems: Item[];
  today: string;
  onClose: () => void;
  onSave: (draft: {
    title: string | null;
    memberId: string | null;
    assignedUserId: string | null;
    ownerUserId: string | null;
    state: string;
    description: string | null;
    dueDate: string | null;
    hideUntilDate: string | null;
  }) => void;
}) {
  const typeDef = findTaskType(taskTypes, task.type);
  const showTitle = typeDef?.configuration.showTaskTitle ?? true;

  const [title, setTitle] = useState(task.title ?? "");
  const [memberId, setMemberId] = useState(task.member_id);
  const [assignedUserId, setAssignedUserId] = useState(task.assigned_user_id);
  const [ownerUserId, setOwnerUserId] = useState(task.owner_user_id);
  const [state, setState] = useState(task.state);
  const [description, setDescription] = useState(task.description ?? "");

  const [dueDate, setDueDate] = useState(task.due_date ?? "");
  const [hideUntil, setHideUntil] = useState(task.hide_until_date ?? "");
  let dueError: string | null = null;
  let hideError: string | null = null;
  let parsedDueDate: string | null = null;
  let parsedHideUntil: string | null = null;
  try { parsedDueDate = parseTaskDate(dueDate, "Due date"); }
  catch (error) { dueError = error instanceof Error ? error.message : "Invalid due date."; }
  try { parsedHideUntil = resolveHideUntil(hideUntil, today); }
  catch (error) { hideError = error instanceof Error ? error.message : "Invalid hide until date."; }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (dueError || hideError) return;
    onSave({
      title: title.trim() || null,
      memberId,
      assignedUserId,
      ownerUserId,
      state,
      description: description.trim() || null,
      dueDate: parsedDueDate,
      hideUntilDate: parsedHideUntil,
    });
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit task</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {showTitle && (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="edit-title">Title</Label>
              <Input
                id="edit-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Task title"
              />
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="edit-member">Member</Label>
            <Combobox
              id="edit-member"
              items={memberItems}
              value={memberId}
              onChange={setMemberId}
              placeholder="Select member"
              searchPlaceholder="Search members…"
              emptyText="No members found."
              clearable
              clearLabel="No member"
            />
          </div>

          <Table>
            <TableBody>
              <TableRow>
                <TableCell className="w-28 font-medium">Type</TableCell>
                <TableCell>
                  {typeDef ? (
                    <TypeBadge taskType={typeDef} size="big" />
                  ) : (
                    <span className="text-sm text-muted-foreground">—</span>
                  )}
                </TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="w-28 font-medium">Status</TableCell>
                <TableCell>
                  {typeDef ? (
                    <StatePicker
                      typeDef={typeDef}
                      value={state}
                      showLabel
                      align="start"
                      onSelect={(toState) => setState(toState)}
                    />
                  ) : (
                    <span className="text-sm text-muted-foreground">—</span>
                  )}
                </TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="font-medium">
                  <Label htmlFor="edit-assignee">Assignee</Label>
                </TableCell>
                <TableCell>
                  <Combobox
                    items={userItems}
                    id="edit-assignee"
                    value={assignedUserId}
                    onChange={setAssignedUserId}
                    placeholder="Select assignee"
                    searchPlaceholder="Search users…"
                    emptyText="No users found."
                    clearable
                    clearLabel="No assignee"
                  />
                </TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="font-medium">
                  <Label htmlFor="edit-owner">Owner</Label>
                </TableCell>
                <TableCell>
                  <Combobox
                    id="edit-owner"
                    items={userItems}
                    value={ownerUserId}
                    onChange={setOwnerUserId}
                    placeholder="Select owner"
                    searchPlaceholder="Search users…"
                    emptyText="No users found."
                    clearable
                    clearLabel="No owner"
                  />
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="edit-description">Description</Label>
            <Textarea
              id="edit-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              placeholder="Add details…"
            />
          </div>

          <TaskDateFields dueDate={dueDate} hideUntil={hideUntil}
            onDueDateChange={setDueDate} onHideUntilChange={setHideUntil}
            dueError={dueError} hideError={hideError}
            hidePreview={parsedHideUntil
              ? parsedHideUntil > today ? `Visible on ${taskDateLabel(parsedHideUntil)}.` : "Visible now."
              : null} />

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={!!dueError || !!hideError}>Save</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
