"use client";

import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useScheduleCellEditor } from "./use-schedule-cell-editor";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  SUNDAY_MEETING_TYPE_LABELS,
  SUNDAY_MEETING_TYPES,
  type SundayMeeting,
  type SundayMeetingType,
} from "@/lib/sunday-meetings/types";

export function MeetingTypePicker({
  meeting,
  onChange,
}: {
  meeting: SundayMeeting;
  onChange: (type: SundayMeetingType) => void;
}) {
  const [open, setOpen] = useState(false);
  const seedRef = useRef<string | undefined>(undefined);
  const itemsRef = useRef(new Map<SundayMeetingType, HTMLDivElement>());
  const restoreCell = useScheduleCellEditor((seed) => {
    seedRef.current = seed;
    flushSync(() => setOpen(true));
  });
  useEffect(() => {
    if (!open || !seedRef.current) return;
    const seed = seedRef.current.toLowerCase();
    const match = SUNDAY_MEETING_TYPES.find((type) =>
      SUNDAY_MEETING_TYPE_LABELS[type].toLowerCase().startsWith(seed),
    );
    const frame = requestAnimationFrame(() => {
      if (match) itemsRef.current.get(match)?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [open]);
  return (
    <Select
      open={open}
      onOpenChange={(value) => {
        seedRef.current = undefined;
        setOpen(value);
      }}
      value={meeting.type}
      onValueChange={(value) => {
        const type = SUNDAY_MEETING_TYPES.find((type) => type === value);
        if (type) onChange(type);
      }}
    >
      <SelectTrigger
        aria-label={`Meeting type for ${meeting.date}`}
        size="sm"
        className="min-w-40"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent
        onCloseAutoFocus={
          restoreCell
            ? (event) => {
                event.preventDefault();
                restoreCell();
              }
            : undefined
        }
      >
        <SelectGroup>
          {SUNDAY_MEETING_TYPES.map((type) => (
            <SelectItem
              key={type}
              value={type}
              ref={(item) => {
                if (item) itemsRef.current.set(type, item);
                else itemsRef.current.delete(type);
              }}
            >
              {SUNDAY_MEETING_TYPE_LABELS[type]}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}
