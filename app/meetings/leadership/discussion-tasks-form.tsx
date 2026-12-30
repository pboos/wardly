"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Field, FieldSet, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type {
  AgendaRow,
  LeadershipData,
} from "@/lib/leadership-meetings/loaders";
import type { MeetingCommand } from "@/lib/leadership-meetings/types";
import { ChoiceField } from "./choice-field";
export function DiscussionTasksForm({
  item,
  data,
  pending,
  onSave,
}: {
  item: AgendaRow;
  data: LeadershipData;
  pending: boolean;
  onSave: (command: MeetingCommand) => Promise<boolean>;
}) {
  const t = useTranslations("leadershipMeetings.tasksForm");
  const [mode, setMode] = useState("new"),
    [title, setTitle] = useState(""),
    [assignee, setAssignee] = useState("none"),
    [taskId, setTaskId] = useState("");
  const [requestId, setRequestId] = useState(() => crypto.randomUUID());
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void onSave(
          mode === "new"
            ? {
                kind: "task",
                itemId: item.id,
                title,
                assignedUserId: assignee === "none" ? null : assignee,
                requestId,
              }
            : { kind: "link", itemId: item.id, taskId },
        ).then((saved) => {
          if (saved) {
            setTitle("");
            setTaskId("");
            setRequestId(crypto.randomUUID());
          }
        });
      }}
    >
      <FieldSet disabled={pending}>
        <ChoiceField
          id="task-mode"
          label={t("mode")}
          value={mode}
          onChange={setMode}
          options={[
            { value: "new", label: t("create") },
            { value: "existing", label: t("link") },
          ]}
        />
        {mode === "new" ? (
          <>
            <Field>
              <FieldLabel htmlFor="followup-title">{t("action")}</FieldLabel>
              <Input
                id="followup-title"
                required
                maxLength={200}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </Field>
            <ChoiceField
              id="followup-assignee"
              label={t("assignedTo")}
              value={assignee}
              onChange={setAssignee}
              options={[
                { value: "none", label: t("unassigned") },
                ...data.users.map((u) => ({ value: u.id, label: u.name })),
              ]}
            />
          </>
        ) : (
          <ChoiceField
            id="followup-existing"
            label={t("existing")}
            value={taskId}
            onChange={setTaskId}
            options={data.tasks.map((task) => ({
              value: task.id,
              label: task.title || t("untitled"),
            }))}
          />
        )}
        <Button
          type="submit"
          disabled={pending || (mode === "existing" && !taskId)}
        >
          {pending ? t("saving") : t("save")}
        </Button>
      </FieldSet>
    </form>
  );
}
