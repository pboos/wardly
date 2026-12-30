"use client";

import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useFormatDate } from "@/components/use-format-date";
import { Textarea } from "@/components/ui/textarea";
import type { SundayMeeting } from "@/lib/sunday-meetings/types";
import { updateSundayMeetingInformation as updateSundayMeetingInformationAction } from "./actions";
import { useAppMutation } from "@/lib/actions/use-app-mutation";
import { useScheduleCellEditor } from "./use-schedule-cell-editor";

export function InformationCell({ meeting }: { meeting: SundayMeeting }) {
  const router = useRouter();
  const t = useTranslations("sundayMeetings.information");
  const { calendar } = useFormatDate();
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const busy = useRef(false);
  const cancelled = useRef(false);
  const [value, setValue] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { execute: updateSundayMeetingInformation, isPending } = useAppMutation(
    updateSundayMeetingInformationAction,
  );
  function open(seed?: string) {
    if (value !== null) {
      inputRef.current?.focus();
      return;
    }
    cancelled.current = false;
    flushSync(() => {
      setValue(seed ?? meeting.information ?? "");
      setError(null);
    });
    inputRef.current?.focus();
    const input = inputRef.current;
    if (input) input.setSelectionRange(input.value.length, input.value.length);
  }
  const restoreCell = useScheduleCellEditor(open, "text");
  function close(restoreFocus = true) {
    setValue(null);
    if (restoreFocus) restoreCell?.();
  }
  async function save(restoreFocus = true) {
    if (value === null || busy.current || cancelled.current) return;
    if (value.trim() === (meeting.information ?? "")) {
      close(restoreFocus);
      return;
    }
    busy.current = true;
    setError(null);
    try {
      await updateSundayMeetingInformation(meeting.id, value.trim() || null);
      close(restoreFocus && document.activeElement === inputRef.current);
      router.refresh();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : t("saveFailed"),
      );
    } finally {
      busy.current = false;
    }
  }
  if (value === null)
    return (
      <span
        className="block line-clamp-2 whitespace-pre-wrap break-words"
        title={meeting.information ?? undefined}
      >
        {meeting.information || t("add")}
      </span>
    );
  return (
    <div className="flex min-w-40 flex-col gap-1">
      <Textarea
        ref={inputRef}
        aria-label={t("label", { date: calendar(meeting.date, "short") })}
        aria-invalid={Boolean(error)}
        value={value}
        rows={3}
        readOnly={isPending}
        onChange={(event) => setValue(event.target.value)}
        onBlur={() => {
          void save(false);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            if (busy.current) return;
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
