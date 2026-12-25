import Link from "next/link";
import { useState } from "react";
import { IconArrowLeft, IconArrowRight, IconRestore } from "@tabler/icons-react";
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
import { positionLabel } from "@/lib/callings/catalog";
import type { Board, Change, Run, Status } from "@/lib/callings/types";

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
          {change.kind === "call" ? "Call" : "Release"} {name}
        </DialogTitle>
        <DialogDescription>{positionLabel(change.position)}</DialogDescription>
      </DialogHeader>
      {mode === "reset" ? (
        <>
          <p>Remove this change and its memo from the variant? Other changes and existing tasks will stay.</p>
          <DialogFooter>
            <Button variant="outline" disabled={pending} onClick={() => setMode("details")}>
              Cancel
            </Button>
            <Button variant="destructive" disabled={pending} onClick={() => submit({ action: "reset", changeId })}>
              Confirm reset
            </Button>
          </DialogFooter>
        </>
      ) : mode === "task" ? (
        <>
          <p className="text-sm text-muted-foreground">
            Marking this task Done updates Current for the ward and removes this change from the variant.
          </p>
          <FieldGroup className="gap-4">
            <Field>
              <FieldLabel htmlFor="responsible">Responsible</FieldLabel>
              <Select value={assigneeId} onValueChange={setAssigneeId} disabled={pending}>
                <SelectTrigger id="responsible" className="w-full">
                  <SelectValue placeholder="Choose a ward user" />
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
              <FieldLabel htmlFor="task-note">Task note (optional)</FieldLabel>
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
              Back
            </Button>
            <Button
              disabled={pending || !assigneeId}
              onClick={() => submit({ action: "task", changeId, assigneeId, memo: note })}
            >
              Create task
            </Button>
          </DialogFooter>
        </>
      ) : (
        <>
          {state === "conflict" && (
            <p className="text-destructive">
              Conflict. This change cannot apply to the current assignments or member. Check the chart before
              resetting it.
            </p>
          )}
          {state === "fulfilled" && <p>Current callings already reflect this change.</p>}
          <FieldGroup className="gap-3">
            <Field>
              <FieldLabel htmlFor="change-memo">Memo</FieldLabel>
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
              <FieldLabel htmlFor="pray">Pray</FieldLabel>
            </Field>
          </FieldGroup>
          {task ? (
            <Button asChild variant="outline" className="h-auto min-h-9 whitespace-normal wrap-anywhere">
              <Link href={`/tasks?task=${encodeURIComponent(task.id)}`}>
                View task · {task.status} · {task.assignee ?? "Unassigned"}{" "}
                <IconArrowRight data-icon="inline-end" />
              </Link>
            </Button>
          ) : (
            state === "pending" && (
              <Button variant="outline" disabled={pending || dirty} onClick={() => setMode("task")}>
                Create task <IconArrowRight data-icon="inline-end" />
              </Button>
            )
          )}
          <DialogFooter>
            {back && (
              <Button variant="ghost" disabled={pending} onClick={back}>
                <IconArrowLeft data-icon="inline-start" /> Changes
              </Button>
            )}
            <Button variant="ghost" disabled={pending} onClick={() => setMode("reset")}>
              <IconRestore data-icon="inline-start" /> Reset change
            </Button>
            {!task && (
              <Button
                disabled={pending || !dirty}
                onClick={() => submit({ action: "note", changeId, pray, memo })}
              >
                Save
              </Button>
            )}
          </DialogFooter>
        </>
      )}
    </>
  );
}
