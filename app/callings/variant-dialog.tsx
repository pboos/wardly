import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel, FieldDescription } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { Board, Run } from "@/lib/callings/types";
import { TaskDetailSelect } from "@/app/tasks/task-detail-select";

export function VariantDialog({
  board,
  run,
  pending,
  close,
}: {
  board: Board;
  run: Run;
  pending: boolean;
  close: () => void;
}) {
  const thisYear = Number(board.today.slice(0, 4));
  const [year, setYear] = useState(String(thisYear));
  const [name, setName] = useState("");
  const [copyId, setCopyId] = useState("current");
  return (
    <Dialog open onOpenChange={(open) => !open && !pending && close()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto" showCloseButton={!pending}>
        <DialogHeader>
          <DialogTitle>New variant</DialogTitle>
          <DialogDescription>
            Try changes without updating current callings. All ward users can see this plan.
          </DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-5"
          onSubmit={(e) => {
            e.preventDefault();
            if (!pending)
              void run({
                action: "variant",
                name,
                year: Number(year),
                copyId: copyId === "current" ? undefined : copyId,
              });
          }}
        >
          <FieldGroup className="gap-4">
            <Field>
              <FieldLabel htmlFor="plan-name">Variant name</FieldLabel>
              <Input
                id="plan-name"
                maxLength={70}
                autoFocus
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </Field>
            <Field>
              <TaskDetailSelect
                label="Planning year"
                value={year}
                onChange={setYear}
                options={[thisYear, thisYear + 1].map((y) => ({ value: String(y), label: String(y) }))}
              />
              <FieldDescription>Use next year to include youth moving to a new group in January.</FieldDescription>
            </Field>
            {board.variants.length > 0 && (
              <Field>
                <TaskDetailSelect
                  label="Start from"
                  value={copyId}
                  onChange={setCopyId}
                  options={[
                    { value: "current", label: "Current callings" },
                    ...board.variants.map((v) => ({ value: v.id, label: v.name })),
                  ]}
                />
                {copyId !== "current" && (
                  <FieldDescription>
                    Copies proposals and memos. Existing tasks stay with the original variant.
                  </FieldDescription>
                )}
              </Field>
            )}
          </FieldGroup>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={pending} onClick={close}>
              Cancel
            </Button>
            <Button disabled={pending || !name.trim()}>Create variant</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
