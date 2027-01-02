import Link from "next/link";
import { useState } from "react";
import { IconArrowLeft, IconArrowRight, IconRestore } from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { callingTaskStatus } from "@/lib/callings/task-status";
import type { Board, Change, Run, Status } from "@/lib/callings/types";
import { useCallingLabels } from "./use-calling-labels";

export function EditChange({
  name,
  change,
  state,
  users,
  pending,
  submit,
  back,
}: {
  name: string;
  change: Change;
  state: Status;
  users: Board["users"];
  pending: boolean;
  submit: Run;
  back?: () => void;
}) {
  const t = useTranslations("callings");
  const tCommon = useTranslations("common");
  const tRoot = useTranslations();
  const labels = useCallingLabels();
  const [mode, setMode] = useState<"details" | "task" | "reset">("details");
  const [memo, setMemo] = useState(change.memo);
  const [pray, setPray] = useState(change.pray);
  const [assigneeId, setAssigneeId] = useState("");
  const [note, setNote] = useState("");
  const dirty = memo !== change.memo || pray !== change.pray;
  const { id: changeId, task } = change;

  return (
    <>
      <DialogHeader className="pr-7">
        <DialogTitle>
          {t(change.kind === "call" ? "edit.callTitle" : "edit.releaseTitle", { name })}
        </DialogTitle>
        <DialogDescription>{labels.position(change.position)}</DialogDescription>
      </DialogHeader>
      {mode === "reset" ? (
        <>
          <p>{t("edit.resetQuestion")}</p>
          <DialogFooter>
            <Button variant="outline" disabled={pending} onClick={() => setMode("details")}>
              {tCommon("cancel")}
            </Button>
            <Button variant="destructive" disabled={pending} onClick={() => submit({ action: "reset", changeId })}>
              {t("edit.confirmReset")}
            </Button>
          </DialogFooter>
        </>
      ) : mode === "task" ? (
        <>
          <p className="text-sm text-muted-foreground">
            {t("edit.taskHint")}
          </p>
          <FieldGroup className="gap-4">
            <Field>
              <FieldLabel htmlFor="responsible">{t("edit.responsible")}</FieldLabel>
              <Select value={assigneeId} onValueChange={setAssigneeId} disabled={pending}>
                <SelectTrigger id="responsible" className="w-full">
                  <SelectValue placeholder={t("edit.chooseUser")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {users.map((user) => (
                      <SelectItem key={user.id} value={user.id}>
                        {user.name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel htmlFor="task-note">{t("edit.taskNote")}</FieldLabel>
              <Textarea
                id="task-note"
                value={note}
                maxLength={2000}
                disabled={pending}
                onChange={(event) => setNote(event.target.value)}
              />
            </Field>
          </FieldGroup>
          <DialogFooter>
            <Button variant="outline" disabled={pending} onClick={() => setMode("details")}>
              {t("edit.back")}
            </Button>
            <Button
              disabled={pending || !assigneeId}
              onClick={() => submit({ action: "task", changeId, assigneeId, memo: note })}
            >
              {t("edit.createTask")}
            </Button>
          </DialogFooter>
        </>
      ) : (
        <>
          {state === "conflict" && (
            <p className="text-destructive">
              {t("edit.conflict")}
            </p>
          )}
          {state === "fulfilled" && <p>{t("edit.fulfilled")}</p>}
          <FieldGroup className="gap-3">
            <Field>
              <FieldLabel htmlFor="change-memo">{t("memo")}</FieldLabel>
              <Textarea
                id="change-memo"
                disabled={pending || !!task}
                maxLength={2000}
                value={memo}
                onChange={(event) => setMemo(event.target.value)}
              />
            </Field>
            <Field orientation="horizontal">
              <Checkbox
                id="pray"
                checked={pray}
                disabled={pending || !!task}
                onCheckedChange={(checked) => setPray(checked === true)}
              />
              <FieldLabel htmlFor="pray">{t("pray")}</FieldLabel>
            </Field>
          </FieldGroup>
          {task ? (
            <Button asChild variant="outline" className="h-auto min-h-9 whitespace-normal wrap-anywhere">
              <Link href={`/tasks?task=${encodeURIComponent(task.id)}`}>
                {t("edit.viewTask", { status: callingTaskStatus(task, tRoot), assignee: task.assignee ?? t("edit.unassigned") })}{" "}
                <IconArrowRight data-icon="inline-end" />
              </Link>
            </Button>
          ) : (
            state === "pending" && (
              <Button variant="outline" disabled={pending || dirty} onClick={() => setMode("task")}>
                {t("edit.createTask")} <IconArrowRight data-icon="inline-end" />
              </Button>
            )
          )}
          <DialogFooter>
            {back && (
              <Button variant="ghost" disabled={pending} onClick={back}>
                <IconArrowLeft data-icon="inline-start" /> {t("edit.changes")}
              </Button>
            )}
            <Button variant="ghost" disabled={pending} onClick={() => setMode("reset")}>
              <IconRestore data-icon="inline-start" /> {t("edit.reset")}
            </Button>
            {!task && (
              <Button
                disabled={pending || !dirty}
                onClick={() => submit({ action: "note", changeId, pray, memo })}
              >
                {tCommon("save")}
              </Button>
            )}
          </DialogFooter>
        </>
      )}
    </>
  );
}
