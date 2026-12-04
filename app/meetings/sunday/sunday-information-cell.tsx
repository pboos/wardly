"use client";

import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { SundayMeeting } from "@/lib/sunday-meetings/types";
import { updateSundayMeetingInformation as updateSundayMeetingInformationAction } from "./actions";
import { useAppMutation } from "@/lib/actions/use-app-mutation";
import { useScheduleCellEditor } from "./use-schedule-cell-editor";

export function InformationCell({ meeting }: { meeting: SundayMeeting }) {
  const router = useRouter();
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const busy = useRef(false);
  const cancelled = useRef(false);
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const { execute: updateSundayMeetingInformation, isPending } = useAppMutation(
    updateSundayMeetingInformationAction,
  );
  function open(seed?: string) {
    cancelled.current = false;
    flushSync(() => {
      setValue(seed ?? meeting.information ?? "");
      setError(null);
      setEditing(true);
    });
    inputRef.current?.focus();
    const input = inputRef.current;
    if (input) input.setSelectionRange(input.value.length, input.value.length);
  }
  const restoreCell = useScheduleCellEditor(open, "text");
  function close(restoreFocus = true) {
    setEditing(false);
    if (restoreFocus) {
      if (restoreCell) restoreCell();
      else requestAnimationFrame(() => triggerRef.current?.focus());
    }
  }
  async function save(restoreFocus = true) {
    if (busy.current || cancelled.current) return;
    if (value.trim() === (meeting.information ?? "")) {
      close(restoreFocus);
      return;
    }
    busy.current = true;
    setError(null);
    try {
      await updateSundayMeetingInformation(meeting.id, value.trim() || null);
      close(restoreFocus);
      router.refresh();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not save information.",
      );
    } finally {
      busy.current = false;
    }
  }
  if (!editing)
    return (
      <Button
        ref={triggerRef}
        type="button"
        variant="ghost"
        size="sm"
        className="h-auto min-h-8 max-w-48 whitespace-pre-wrap break-words text-left"
        onClick={() => open()}
      >
        {meeting.information || "Add information"}
      </Button>
    );
  return (
    <div className="flex min-w-40 flex-col gap-1">
      <Textarea
        ref={inputRef}
        aria-label={`Meeting information for ${meeting.date}`}
        aria-invalid={Boolean(error)}
        value={value}
        rows={3}
        disabled={isPending}
        onChange={(event) => setValue(event.target.value)}
        onBlur={() => {
          void save(false);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            cancelled.current = true;
            close();
          } else if (
            event.key === "Enter" &&
            !event.shiftKey &&
            !event.nativeEvent.isComposing
          ) {
            event.preventDefault();
            event.stopPropagation();
            void save();
          }
        }}
      />
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
