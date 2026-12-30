"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { LeadershipData } from "@/lib/leadership-meetings/loaders";
import type { MeetingCommand } from "@/lib/leadership-meetings/types";
import { ChoiceField } from "./choice-field";
export function MeetingControlsDialog({
  meeting,
  mode,
  pending,
  onClose,
  onSave,
}: {
  meeting: NonNullable<LeadershipData["meeting"]>;
  mode: "reschedule" | "close" | "cancel";
  pending: boolean;
  onClose: () => void;
  onSave: (command: MeetingCommand) => Promise<void>;
}) {
  const t = useTranslations("leadershipMeetings.controls");
  const [date, setDate] = useState(meeting.date),
    [time, setTime] = useState(meeting.start_time),
    [unfinished, setUnfinished] = useState<"defer" | "skip">("defer");
  const label =
    mode === "reschedule"
      ? t("reschedule")
      : mode === "close"
        ? t("close")
        : t("cancel");
  return (
    <Dialog
      open
      onOpenChange={(o) => {
        if (!o && !pending) onClose();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{label}</DialogTitle>
          <DialogDescription>
            {mode === "reschedule"
              ? t("rescheduleDescription")
              : t("closeDescription")}
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void onSave(
              mode === "reschedule"
                ? {
                    kind: "reschedule",
                    meetingId: meeting.id,
                    date,
                    startTime: time,
                  }
                : {
                    kind: "meeting",
                    meetingId: meeting.id,
                    operation: mode,
                    unfinished,
                  },
            );
          }}
        >
          <FieldGroup>
            {mode === "reschedule" ? (
              <>
                <Field>
                  <FieldLabel htmlFor="reschedule-date">
                    {t("date")}
                  </FieldLabel>
                  <Input
                    id="reschedule-date"
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    required
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="reschedule-time">{t("startTime")}</FieldLabel>
                  <Input
                    id="reschedule-time"
                    type="time"
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    required
                  />
                </Field>
              </>
            ) : (
              <ChoiceField
                id="unfinished"
                label={t("unfinished")}
                value={unfinished}
                onChange={(v) => setUnfinished(v === "skip" ? "skip" : "defer")}
                options={[
                  { value: "defer", label: t("defer") },
                  { value: "skip", label: t("skip") },
                ]}
              />
            )}
            <Button type="submit" disabled={pending}>
              {pending ? t("saving") : label}
            </Button>
          </FieldGroup>
        </form>
      </DialogContent>
    </Dialog>
  );
}
