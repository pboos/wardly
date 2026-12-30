"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useFormatDate } from "@/components/use-format-date";
import { Button } from "@/components/ui/button";
import { Combobox, type ComboboxItem } from "@/components/ui/combobox";
import {
  Dialog,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { parseTaskDate, resolveHideUntil, TaskDateError } from "@/lib/tasks/dates";
import { resolveTaskType } from "@/lib/tasks/details";
import { withAaronicSustaining } from "@/lib/tasks/calling-details";
import { changedTaskFields, taskEditValues, type TaskPatch } from "@/lib/tasks/edit";
import type { Task, TaskType } from "@/lib/tasks/types";
import { findTaskState, findTaskType } from "@/lib/tasks/utils";
import { StatePicker } from "./state-picker";
import { TaskDateFields } from "./task-date-fields";
import {
  changeOrdinationYear,
  hasTaskDetails,
  makeTaskDetailsDraft,
  taskDetailsFromDraft,
} from "./task-details-draft";
import { TaskDialogContent } from "./task-dialog-content";
import { TaskDetailsFields } from "./task-details-fields";
import { TypeBadge } from "./type-badge";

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
  memberItems: (ComboboxItem & { birthYear: number | null })[];
  userItems: ComboboxItem[];
  today: string;
  onClose: () => void;
  onSave: (patch: TaskPatch) => Promise<void>;
}) {
  const t = useTranslations("tasks.edit");
  const tDates = useTranslations("tasks.dateFields");
  const tCommon = useTranslations("common");
  const tAssignee = useTranslations("assignee");
  const { calendar } = useFormatDate();
  const [initial] = useState(() => taskEditValues(task));
  const baseType = findTaskType(taskTypes, task.type);
  const release = task.type === "calling_release";
  const kind = release ? "calling" : hasTaskDetails(task.type) ? task.type : null;
  const [title, setTitle] = useState(task.title ?? "");
  const [memberId, setMemberId] = useState(task.member_id);
  const [assignedUserId, setAssignedUserId] = useState(task.assigned_user_id);
  const [ownerUserId, setOwnerUserId] = useState(task.owner_user_id);
  const [state, setState] = useState(task.state);
  const [description, setDescription] = useState(task.description ?? "");
  const [dueDate, setDueDate] = useState(task.due_date ?? "");
  const [hideUntil, setHideUntil] = useState(task.hide_until_date ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const saving = useRef(false);

  const currentYear = Number(today.slice(0, 4));
  const birthYear = memberItems.find((member) => member.value === memberId)?.birthYear ?? null;
  const [detailsDraft, setDetailsDraft] = useState(() =>
    kind && task.details ? makeTaskDetailsDraft(kind, currentYear, birthYear, task.details) : null,
  );
  const details = detailsDraft ? taskDetailsFromDraft(detailsDraft, birthYear) : null;
  const typeDef = baseType && resolveTaskType(baseType, details ?? task.details);

  let selectedState = state;
  if (baseType && typeDef && !findTaskState(typeDef, state)) {
    const originalTypeDef = resolveTaskType(baseType, task.details);
    const oldIndex = originalTypeDef.states.findIndex((item) => item.state === state);
    if (oldIndex !== -1) {
      selectedState =
        originalTypeDef.states.slice(0, oldIndex).reverse().find((item) => findTaskState(typeDef, item.state))?.state
        ?? typeDef.states[0]?.state ?? state;
    }
  }

  const titleOnlyOrdination = initial.details?.kind === "priesthood_aaronic" && !initial.memberId && !!initial.title;
  const memberRequired = !!detailsDraft && !titleOnlyOrdination && (kind === "calling" || kind === "priesthood_aaronic");
  const showTitle = titleOnlyOrdination || (!detailsDraft && (baseType?.configuration.showTaskTitle ?? true));

  let dueError: string | null = null;
  let hideError: string | null = null;
  let parsedDueDate: string | null = null;
  let parsedHideUntil: string | null = null;
  const dateError = (error: unknown, field: string) => error instanceof TaskDateError
    ? tDates(`errors.${error.code}`, { field })
    : error instanceof Error ? error.message : tDates("errors.invalidDate", { field });
  try { parsedDueDate = parseTaskDate(dueDate, "Due date"); }
  catch (error) { dueError = dateError(error, tDates("dueDate")); }
  try { parsedHideUntil = resolveHideUntil(hideUntil, today); }
  catch (error) { hideError = dateError(error, tDates("hideUntil")); }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (saving.current || dueError || hideError) return;
    const titleValue = title.trim() || null;
    if ((memberRequired || (titleOnlyOrdination && !titleValue)) && !memberId) {
      setError(t("errors.chooseMember"));
      return;
    }
    if (detailsDraft && !details) {
      setError(t("errors.detailsBeforeSave"));
      return;
    }
    if (details?.kind === "member_welcome" && !memberId && !titleValue) {
      setError(t("errors.memberName"));
      return;
    }

    saving.current = true;
    setPending(true);
    setError(null);
    try {
      const patch = changedTaskFields(initial, {
        title: titleValue,
        memberId,
        assignedUserId,
        ownerUserId,
        state: selectedState,
        description: description.trim() || null,
        dueDate: parsedDueDate,
        hideUntilDate: parsedHideUntil,
        details,
      });
      if (Object.keys(patch).length) await onSave(patch);
      onClose();
    } catch (error) {
      setError(error instanceof Error ? error.message : t("errors.saveFailed"));
    } finally {
      saving.current = false;
      setPending(false);
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !saving.current) onClose();
      }}
    >
      <TaskDialogContent
        className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg"
        showCloseButton={!pending}
        aria-describedby={undefined}
      >
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          {baseType && <TypeBadge taskType={baseType} size="big" />}
        </DialogHeader>
        <form onSubmit={handleSubmit} className="flex min-w-0 flex-col gap-4">
          <fieldset disabled={pending} className="min-w-0">
            <FieldGroup className="gap-4">
              <Field className="gap-1.5">
                <FieldLabel htmlFor="edit-member">{t("member")}</FieldLabel>
                <Combobox
                  id="edit-member"
                  items={memberItems}
                  value={memberId}
                  onChange={(id) => {
                    if (memberId !== id && detailsDraft?.kind === "priesthood_aaronic") {
                      const selectedBirthYear = memberItems.find((member) => member.value === id)?.birthYear ?? null;
                      setDetailsDraft(changeOrdinationYear(
                        { ...detailsDraft, office: "", firstConferral: null },
                        detailsDraft.ordinationYear,
                        selectedBirthYear,
                      ));
                    }
                    setMemberId(id);
                  }}
                  placeholder={t("selectMember")}
                  searchPlaceholder={t("searchMembers")}
                  emptyText={t("noMembers")}
                  clearable={!memberRequired}
                  clearLabel={t("noMember")}
                  className="min-h-11"
                />
              </Field>

              {showTitle && (
                <Field className="gap-1.5">
                  <FieldLabel htmlFor="edit-title">{kind === "member_welcome" ? t("name") : t("titleLabel")}</FieldLabel>
                  <Input id="edit-title" value={title} onChange={(event) => setTitle(event.target.value)} className="min-h-11" />
                </Field>
              )}

              {detailsDraft ? (
                <TaskDetailsFields
                  release={release}
                  draft={detailsDraft}
                  title={title}
                  memberId={memberId}
                  birthYear={birthYear}
                  currentYear={currentYear}
                  onChange={draft => setDetailsDraft(!release && draft.kind === "calling"
                    ? withAaronicSustaining(draft, baseType?.configuration.aaronicSustaining,
                        task.details?.kind === "calling" ? task.details : undefined)
                    : draft)}
                  onTitleChange={setTitle}
                />
              ) : kind && (
                <Field className="gap-1.5">
                  <FieldDescription>{t("savedWithoutDetails", { kind: release ? "calling_release" : kind })}</FieldDescription>
                  <Button type="button" variant="outline" className="w-fit" onClick={() =>
                    setDetailsDraft(makeTaskDetailsDraft(kind, currentYear, birthYear))
                  }>
                    {t("addDetails")}
                  </Button>
                </Field>
              )}

              {typeDef && (
                <Field className="gap-1.5">
                  <FieldLabel htmlFor="edit-status">{t("status")}</FieldLabel>
                  <StatePicker
                    id="edit-status"
                    typeDef={typeDef}
                    value={selectedState}
                    ownerUserId={ownerUserId}
                    buttonClassName="min-h-11"
                    onSelect={setState}
                  />
                </Field>
              )}

              <FieldGroup className="grid gap-4 sm:grid-cols-2">
                <Field className="min-w-0 gap-1.5">
                  <FieldLabel htmlFor="edit-assignee">{t("assignee")}</FieldLabel>
                  <Combobox
                    items={userItems}
                    id="edit-assignee"
                    value={assignedUserId}
                    onChange={setAssignedUserId}
                    placeholder={t("selectAssignee")}
                    searchPlaceholder={tAssignee("searchPlaceholder")}
                    emptyText={tAssignee("empty")}
                    clearable
                    clearLabel={tAssignee("none")}
                    className="min-h-11"
                  />
                </Field>
                <Field className="min-w-0 gap-1.5">
                  <FieldLabel htmlFor="edit-owner">{t("owner")}</FieldLabel>
                  <Combobox
                    id="edit-owner"
                    items={userItems}
                    value={ownerUserId}
                    onChange={setOwnerUserId}
                    placeholder={t("selectOwner")}
                    searchPlaceholder={tAssignee("searchPlaceholder")}
                    emptyText={tAssignee("empty")}
                    clearable
                    clearLabel={t("noOwner")}
                    className="min-h-11"
                  />
                </Field>
              </FieldGroup>

              <Field className="gap-1.5">
                <FieldLabel htmlFor="edit-description">{t("description")}</FieldLabel>
                <Textarea
                  id="edit-description"
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  rows={3}
                />
              </Field>

              <TaskDateFields
                dueDate={dueDate}
                hideUntil={hideUntil}
                onDueDateChange={setDueDate}
                onHideUntilChange={setHideUntil}
                dueError={dueError}
                hideError={hideError}
                hidePreview={parsedHideUntil
                  ? parsedHideUntil > today ? t("visibleOn", { date: calendar(parsedHideUntil) }) : t("visibleNow")
                  : null}
              />
            </FieldGroup>
          </fieldset>

          {error && <FieldError>{error}</FieldError>}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={pending} onClick={onClose}>{tCommon("cancel")}</Button>
            <Button type="submit" disabled={pending || !!dueError || !!hideError}>
              {pending ? t("saving") : tCommon("save")}
            </Button>
          </DialogFooter>
        </form>
      </TaskDialogContent>
    </Dialog>
  );
}
