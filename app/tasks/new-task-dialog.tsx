"use client";

import { Button } from "@/components/ui/button";
import {
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { TaskType, WardMember, WardUser } from "@/lib/tasks/types";
import { withAaronicSustaining } from "@/lib/tasks/calling-details";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { createTask as createTaskAction } from "./actions";
import { useAppMutation } from "@/lib/actions/use-app-mutation";
import { TaskChoiceStep } from "./task-choice-step";
import {
  hasTaskDetails,
  makeTaskDetailsDraft,
  taskDetailsFromDraft,
  type TaskDetailsDraft,
} from "./task-details-draft";
import { TaskDialogContent } from "./task-dialog-content";
import { TaskDetailsFields } from "./task-details-fields";
import { TaskTypeIcon } from "./task-type-icon";

type Step = "type" | "member" | "details" | "title" | "assignee";

export function NewTaskDialog({
  taskTypes,
  members,
  users,
  currentYear,
  onCreated,
  onPendingChange,
}: {
  taskTypes: TaskType[];
  members: WardMember[];
  users: WardUser[];
  currentYear: number;
  onCreated: () => void;
  onPendingChange: (pending: boolean) => void;
}) {
  const { execute: createTask } = useAppMutation(createTaskAction);

  const [step, setStep] = useState<Step>("type");
  const [type, setType] = useState<TaskType | null>(null);
  const [memberId, setMemberId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [detailsDraft, setDetailsDraft] = useState<TaskDetailsDraft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const saving = useRef(false);
  const showTitle = type?.configuration.showTaskTitle ?? true;
  const member = members.find((m) => m.id === memberId);
  const birthYear = member?.birthYear ?? null;
  const release = type?.type === "calling_release";
  const kind = type && hasTaskDetails(type.type) ? type.type : null;
  const titleValue = kind === "priesthood_aaronic" || (kind === "member_welcome" && memberId)
    ? ""
    : showTitle || kind || detailsDraft ? title.trim() : "";
  const optionalMember = kind ? kind === "member_welcome" : showTitle;
  const afterMember = kind || detailsDraft ? "details" : showTitle ? "title" : "assignee";

  async function submit(assignedUserId: string | null) {
    if (saving.current || !type) return;
    const details = detailsDraft ? taskDetailsFromDraft(detailsDraft, birthYear) : null;
    if ((kind || detailsDraft) && !details) {
      setError("Complete the task details before saving.");
      setStep("details");
      return;
    }
    if (!memberId && !titleValue) {
      setError("Enter a title or choose a member.");
      setStep(optionalMember ? afterMember : "member");
      return;
    }
    saving.current = true;
    setPending(true);
    onPendingChange(true);
    setError(null);
    try {
      await createTask({
        type: type.type,
        memberId,
        title: titleValue || null,
        assignedUserId,
        details,
      });
      toast.success("Task added.");
      onCreated();
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Failed to create task. Please try again.",
      );
    } finally {
      saving.current = false;
      setPending(false);
      onPendingChange(false);
    }
  }

  function nextTitle() {
    if (!memberId && !title.trim()) {
      setError("Enter a title or go back to choose a member.");
      return;
    }
    setError(null);
    setStep("assignee");
  }

  function nextDetails() {
    if (!detailsDraft || !taskDetailsFromDraft(detailsDraft, birthYear)) {
      setError("Complete the task details to continue.");
      return;
    }
    if (kind === "member_welcome" && !memberId && !titleValue) {
      setError("Enter the member’s name.");
      return;
    }
    setError(null);
    setStep("assignee");
  }

  return (
    <TaskDialogContent
      className="max-h-[90dvh] overflow-y-auto"
      showCloseButton={!pending}
    >
      <DialogHeader>
        <DialogTitle>Add task</DialogTitle>
        <DialogDescription>
          Select an assignee in the last step to add the task.
        </DialogDescription>
      </DialogHeader>
      {type && step !== "type" && (
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <TaskTypeIcon type={type.type} />
          <span>{type.name}</span>
          {member && (
            <span>
              · {member.first_name} {member.last_name}
            </span>
          )}
          {step === "assignee" && titleValue && <span>· {titleValue}</span>}
        </div>
      )}
      <FieldGroup>
        {step === "type" && (
          <TaskChoiceStep
            key="type"
            label="Task type"
            disabled={pending}
            items={taskTypes.map((t) => ({
              value: t.type,
              label: t.name,
              type: t.type,
            }))}
            onChoose={(value) => {
              const selected = taskTypes.find((t) => t.type === value);
              if (!selected) return;
              if (type?.type !== value) {
                setDetailsDraft(null);
                setTitle("");
              }
              setType(selected);
              setError(null);
              setStep("member");
            }}
          />
        )}
        {step === "member" && (
          <TaskChoiceStep
            key="member"
            label="Member"
            disabled={pending}
            optionalLabel={kind === "member_welcome" ? "Enter name manually" : optionalMember ? "Skip member" : undefined}
            items={members.map((m) => ({
              value: m.id,
              label: `${m.first_name} ${m.last_name}`,
              exclusionTags: m.exclusionTags,
            }))}
            onChoose={(value) => {
              setMemberId(value);
              if (release) {
                setDetailsDraft(value ? detailsDraft ?? makeTaskDetailsDraft("calling", currentYear, null) : null);
                setError(null);
                setStep(value ? "details" : "title");
                return;
              }
              if (kind && (!detailsDraft || (kind === "priesthood_aaronic" && value !== memberId))) {
                const selectedBirthYear = members.find((m) => m.id === value)?.birthYear ?? null;
                setDetailsDraft(makeTaskDetailsDraft(kind, currentYear, selectedBirthYear));
              }
              setError(null);
              setStep(afterMember);
            }}
          />
        )}
        {step === "details" && detailsDraft && (
          <form
            id="new-task-details-form"
            onSubmit={(event) => {
              event.preventDefault();
              nextDetails();
            }}
            onKeyDownCapture={(event) => {
              if (event.key === "Enter" && (event.nativeEvent.isComposing || event.repeat)) {
                event.preventDefault();
                event.stopPropagation();
              }
            }}
          >
            <TaskDetailsFields
              release={release}
              draft={detailsDraft}
              title={title}
              memberId={memberId}
              birthYear={birthYear}
              currentYear={currentYear}
              onChange={(draft) => {
                setDetailsDraft(!release && draft.kind === "calling"
                  ? withAaronicSustaining(draft, type?.configuration.aaronicSustaining)
                  : draft);
                setError(null);
              }}
              onTitleChange={(value) => {
                setTitle(value);
                setError(null);
              }}
              autoFocus
            />
          </form>
        )}
        {step === "title" && (
          <Field data-invalid={!!error}>
            <FieldLabel htmlFor="new-task-title">
              Title{memberId ? " (optional)" : ""}
            </FieldLabel>
            <Input
              id="new-task-title"
              autoFocus
              value={title}
              aria-invalid={!!error}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Task title"
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  if (!e.nativeEvent.isComposing && !e.repeat) nextTitle();
                }
              }}
            />
          </Field>
        )}
        {step === "assignee" && (
          <TaskChoiceStep
            key="assignee"
            label="Assignee"
            disabled={pending}
            optionalLabel="Leave unassigned"
            items={users.map((u) => ({ value: u.id, label: u.name }))}
            onChoose={(value) => void submit(value)}
          />
        )}
      </FieldGroup>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {pending && (
        <p role="status" className="text-sm text-muted-foreground">
          Adding task…
        </p>
      )}
      <DialogFooter>
        {step !== "type" && (
          <Button
            variant="outline"
            disabled={pending}
            onClick={() => {
              setError(null);
              if (step === "member") setStep("type");
              else if (step === "assignee" && afterMember !== "assignee") setStep(afterMember);
              else setStep("member");
            }}
          >
            Back
          </Button>
        )}
        {step === "title" && <Button onClick={nextTitle}>Next</Button>}
        {step === "details" && release && showTitle && (
          <Button variant="ghost" onClick={() => {
            setDetailsDraft(null);
            setError(null);
            setStep("title");
          }}>
            Use title only
          </Button>
        )}
        {step === "details" && (
          <Button type="submit" form="new-task-details-form">Next</Button>
        )}
      </DialogFooter>
    </TaskDialogContent>
  );
}
