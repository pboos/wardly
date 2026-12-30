"use client";
import { Pause, Play, Volume2, VolumeX } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import type { AgendaRow } from "@/lib/leadership-meetings/loaders";
import { formatTimer, type MeetingTimer } from "./use-meeting-timer";
export function DiscussionTimer({
  item,
  timer,
  pending,
  onStart,
}: {
  item: AgendaRow;
  timer: MeetingTimer;
  pending: boolean;
  onStart: () => void;
}) {
  const t = useTranslations("leadershipMeetings.timer");
  const remaining = timer.remainingMs(item.id, item.durationMinutes),
    running = timer.runningId === item.id;
  return (
    <div className="flex flex-col items-center gap-2 rounded-lg bg-muted p-3 sm:flex-row sm:flex-wrap sm:justify-between">
      <span
        className="font-mono text-3xl tabular-nums"
        aria-label={t("remaining")}
        role="timer"
      >
        {formatTimer(remaining)}
      </span>
      {remaining <= 0 && (
        <p role="status" className="text-center font-medium text-destructive">
          {t("timeUp")}
        </p>
      )}
      <div className="flex flex-wrap justify-center gap-2">
        <Button size="sm" disabled={pending} onClick={running ? timer.pause : onStart}>
          {running ? (
            <Pause data-icon="inline-start" />
          ) : (
            <Play data-icon="inline-start" />
          )}
          {running ? t("pause") : timer.hasStarted(item.id) ? t("resume") : t("start")}
        </Button>
        {[1, 2, 5].map((minutes) => (
          <Button
            key={minutes}
            size="sm"
            variant="outline"
            onClick={() => timer.extend(item.id, item.durationMinutes, minutes)}
            aria-label={t("extendLabel", { minutes })}
          >
            {t("extend", { minutes })}
          </Button>
        ))}
      </div>
      <div className="flex flex-wrap justify-center gap-1">
        <Button
          size="sm"
          variant="ghost"
          onClick={timer.toggleMuted}
          aria-pressed={timer.muted}
        >
          {timer.muted ? (
            <VolumeX data-icon="inline-start" />
          ) : (
            <Volume2 data-icon="inline-start" />
          )}
          {timer.muted ? t("unmute") : t("mute")}
        </Button>
        <Button size="sm" variant="ghost" onClick={timer.testSound}>
          {t("testSound")}
        </Button>
      </div>
      {timer.soundError && (
        <p role="alert" className="text-sm text-destructive">
          {timer.soundError}
        </p>
      )}
    </div>
  );
}
