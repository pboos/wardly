"use client";
import { useRef, useState, useTransition } from "react";
import { flushSync } from "react-dom";
import { useScheduleCellEditor } from "./use-schedule-cell-editor";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Dialog, DialogTrigger } from "@/components/ui/dialog";
import type {
  SundayItemMetadata,
  SundayMeetingItem,
} from "@/lib/sunday-meetings/types";
import { useSundayHymns } from "./sunday-hymn-provider";
import { SundayHymnPickerDialog } from "./sunday-hymn-picker-dialog";

export type SundayHymnSlotInput = {
  type: "hymn" | "musical_number";
  metadata: SundayItemMetadata | null;
  content: string | null;
  person: null;
};

export function SundayHymnPicker({
  item,
  allowMusicalNumber,
  onSave,
  inline = false,
}: {
  item: Pick<
    SundayMeetingItem,
    "type" | "metadata" | "content" | "personNameResolved"
  > | null;
  allowMusicalNumber: boolean;
  inline?: boolean;
  onSave: (input: SundayHymnSlotInput) => Promise<unknown>;
}) {
  const router = useRouter();
  const t = useTranslations("sundayMeetings.hymns");
  const { hymns } = useSundayHymns();
  const [seed, setSeed] = useState<string | undefined>();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const saving = useRef(false);
  const number = item?.metadata?.hymnNumber;
  const title = hymns.find((hymn) => hymn.number === number)?.title;
  const musicalText = [item?.content, item?.personNameResolved]
    .filter(Boolean)
    .join(" — ");
  const label =
    item?.type === "musical_number"
      ? musicalText || t("musicalNumber")
      : number
        ? `${number}${title ? ` · ${title}` : ""}`
        : t("addHymn");
  function openEditor(value?: string) {
    if (saving.current) return;
    flushSync(() => {
      setSeed(value);
      setError(null);
      setOpen(true);
    });
  }
  const restoreCell = useScheduleCellEditor(openEditor);
  function close() {
    setOpen(false);
  }
  function save(input: SundayHymnSlotInput) {
    if (saving.current) return;
    saving.current = true;
    setError(null);
    startTransition(async () => {
      try {
        await onSave(input);
        close();
        router.refresh();
      } catch (cause) {
        setError(
          cause instanceof Error ? cause.message : t("updateFailed"),
        );
      } finally {
        saving.current = false;
      }
    });
  }
  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!saving.current) {
          if (value) openEditor();
          else close();
          setError(null);
        }
      }}
    >
      <DialogTrigger asChild>
        <Button
          type="button"
          variant={inline ? "ghost" : "outline"}
          size="sm"
          className="h-auto min-h-8 max-w-full whitespace-normal break-words text-left"
          disabled={pending}
          aria-label={t(item?.type === "musical_number" ? "editMusicalNumberLabel" : "selectHymnLabel", { label })}
        >
          {label}
        </Button>
      </DialogTrigger>
      {open && (
        <SundayHymnPickerDialog
          selectOnOpen={seed === undefined}
          initialNumber={number}
          initialText={
            seed ?? (item?.type === "musical_number" ? musicalText : undefined)
          }
          allowMusicalNumber={allowMusicalNumber}
          canClear={Boolean(
            item && (number || item.content || item.personNameResolved),
          )}
          pending={pending}
          error={error}
          onSave={save}
          onCancel={close}
          onCloseAutoFocus={
            restoreCell
              ? (event) => {
                  event.preventDefault();
                  restoreCell();
                }
              : undefined
          }
        />
      )}
    </Dialog>
  );
}
