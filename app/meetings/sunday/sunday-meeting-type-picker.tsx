"use client";

import { useState } from "react";
import { flushSync } from "react-dom";
import { IconSelector } from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import { useFormatDate } from "@/components/use-format-date";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  SUNDAY_MEETING_TYPES,
  type SundayMeeting,
  type SundayMeetingType,
} from "@/lib/sunday-meetings/types";
import { useScheduleCellEditor } from "./use-schedule-cell-editor";

export function MeetingTypePicker({
  meeting,
  onChange,
}: {
  meeting: SundayMeeting;
  onChange: (type: SundayMeetingType) => void;
}) {
  const t = useTranslations("sundayMeetings");
  const { calendar } = useFormatDate();
  const [query, setQuery] = useState<string | null>(null);
  const open = (seed = "") => flushSync(() => setQuery(seed));
  const restoreCell = useScheduleCellEditor(open);

  return (
    <Popover
      modal
      open={query !== null}
      onOpenChange={(next) => (next ? open() : setQuery(null))}
    >
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="w-full justify-between font-normal"
          aria-label={t("typePicker.triggerLabel", {
            date: calendar(meeting.date, "short"),
            type: t(`meetingTypes.${meeting.type}`),
          })}
        >
          <span className="truncate">
            {t(`meetingTypes.${meeting.type}`)}
          </span>
          <IconSelector data-icon="inline-end" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        aria-label={t("typePicker.label")}
        align="start"
        className="w-64 max-w-[calc(100vw-1rem)] p-0"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          restoreCell?.();
        }}
      >
        <Command defaultValue={meeting.type}>
          <CommandInput
            autoFocus
            aria-label={t("typePicker.search")}
            placeholder={t("typePicker.searchPlaceholder")}
            value={query ?? ""}
            onValueChange={setQuery}
          />
          <CommandList>
            <CommandEmpty>{t("typePicker.empty")}</CommandEmpty>
            <CommandGroup>
              {SUNDAY_MEETING_TYPES.map((type) => (
                <CommandItem
                  key={type}
                  value={type}
                  keywords={[t(`meetingTypes.${type}`)]}
                  onSelect={() => {
                    setQuery(null);
                    if (type !== meeting.type) onChange(type);
                  }}
                >
                  {t(`meetingTypes.${type}`)}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
