"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarClock,
  CircleX,
  DoorClosed,
  Settings,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAppMutation } from "@/lib/actions/use-app-mutation";
import type {
  AgendaRow,
  LeadershipData,
} from "@/lib/leadership-meetings/loaders";
import type {
  AgendaInput,
  MeetingCommand,
} from "@/lib/leadership-meetings/types";
import { changeLeadershipMeeting } from "./actions";
import { AgendaEditor } from "./agenda-editor";
import { AgendaItem } from "./agenda-item";
import { ChoiceField } from "./choice-field";
import { ScheduleDialog } from "./schedule-dialog";
import { SuggestionsDialog } from "./suggestions-dialog";
import { MeetingControlsDialog } from "./meeting-controls-dialog";
import { DiscussionDialog } from "./discussion-dialog";
import { QuickAdd } from "./quick-add";
import { useMeetingTimer } from "./use-meeting-timer";
import { useClockTime } from "./use-clock-time";
import { useFormatDate } from "@/components/use-format-date";
type Modal =
  | {
      kind: "schedule" | "suggestions" | "close" | "cancel" | "reschedule";
    }
  | { kind: "edit"; input: AgendaInput; requestId: string };
export function LeadershipView({ data }: { data: LeadershipData }) {
  const router = useRouter(),
    mutation = useAppMutation(changeLeadershipMeeting),
    timer = useMeetingTimer();
  const t = useTranslations("leadershipMeetings");
  const formatDate = useFormatDate();
  const clockTime = useClockTime();
  const [modal, setModal] = useState<Modal | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const suggestionRequests = useRef(new Map<string, string>());
  const meeting = data.meeting,
    readOnly = !meeting || !["planned", "active"].includes(meeting.status);
  const selected = data.items.find((item) => item.id === selectedId);
  const planned = data.items.reduce(
    (sum, item) => sum + item.durationMinutes + timer.extension(item.id),
    0,
  );
  const remainingMs = data.items
    .filter((item) => item.outcome === "pending")
    .reduce(
      (sum, item) =>
        sum + Math.max(0, timer.remainingMs(item.id, item.durationMinutes)),
      0,
    );
  async function run(command: MeetingCommand, close = true): Promise<boolean> {
    setError("");
    try {
      await mutation.execute(command);
      if (command.kind === "outcome" || command.kind === "remove")
        timer.finish(command.itemId);
      if (command.kind === "edit")
        timer.replan(command.itemId, command.input.durationMinutes);
      if (command.kind === "meeting" && command.operation !== "start")
        timer.pause();
      if (close) setModal(null);
      router.refresh();
      return true;
    } catch (cause) {
      const message =
        cause instanceof Error
          ? cause.message
          : t("view.saveError");
      setError(message);
      toast.error(message);
      router.refresh();
      return false;
    }
  }
  function add(input?: AgendaInput) {
    setModal({
      kind: "edit",
      requestId: crypto.randomUUID(),
      input: input ?? {
        title: "",
        durationMinutes: 5,
        anchorDate: meeting?.date ?? data.today,
        recurrence: { version: 1, kind: "once" },
      },
    });
  }
  function start(item: AgendaRow) {
    timer.primeSound();
    setSelectedId(item.id);
    if (timer.runningId === item.id) return;
    if (meeting?.status === "planned")
      void run(
        { kind: "meeting", meetingId: meeting.id, operation: "start" },
        false,
      ).then((saved) => {
        if (saved) timer.start(item.id, item.durationMinutes);
      });
    else timer.start(item.id, item.durationMinutes);
  }
  function reorder(itemId: string, target: string | -1 | 1) {
    if (!meeting) return;
    const ids = data.items.map((item) => item.id),
      from = ids.indexOf(itemId);
    const to = typeof target === "number" ? from + target : ids.indexOf(target);
    if (to < 0 || to >= ids.length || from === to) return;
    ids.splice(from, 1);
    ids.splice(to, 0, itemId);
    void run({ kind: "reorder", meetingId: meeting.id, itemIds: ids }, false);
  }
  const path =
    data.kind === "bishopric"
      ? "/meetings/bishopric"
      : "/meetings/ward-council";
  const finish = timer.runningId
    ? clockTime(new Date(timer.now + remainingMs), data.timeZone)
    : null;
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">{t(`titles.${data.titleKey}`)}</h1>
        <div className="flex items-center gap-1">
          <Button
            size="icon"
            variant="ghost"
            onClick={timer.toggleMuted}
            aria-label={timer.muted ? t("view.unmuteAlarm") : t("view.muteAlarm")}
            title={timer.muted ? t("view.unmuteAlarm") : t("view.muteAlarm")}
            aria-pressed={timer.muted}
          >
            {timer.muted ? <VolumeX /> : <Volume2 />}
          </Button>
          {meeting?.status === "planned" && (
            <>
              <Button
                size="icon"
                variant="ghost"
                aria-label={t("view.rescheduleMeeting")}
                title={t("view.rescheduleMeeting")}
                disabled={mutation.isPending}
                onClick={() => setModal({ kind: "reschedule" })}
              >
                <CalendarClock />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                aria-label={t("view.cancelMeeting")}
                title={t("view.cancelMeeting")}
                disabled={mutation.isPending}
                onClick={() => setModal({ kind: "cancel" })}
              >
                <CircleX />
              </Button>
            </>
          )}
          {meeting && !readOnly && (
            <Button
              size="icon"
              variant="ghost"
              aria-label={t("view.closeMeeting")}
              title={t("view.closeMeeting")}
              disabled={mutation.isPending}
              onClick={() => setModal({ kind: "close" })}
            >
              <DoorClosed />
            </Button>
          )}
          {data.series && (
            <Button
              size="icon"
              variant="outline"
              aria-label={t("view.meetingSchedule")}
              title={t("view.meetingSchedule")}
              onClick={() => setModal({ kind: "schedule" })}
            >
              <Settings />
            </Button>
          )}
        </div>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {!data.series && (
        <Button
          className="self-start"
          onClick={() => setModal({ kind: "schedule" })}
        >
          {t("view.chooseSchedule")}
        </Button>
      )}
      {data.series && (
        <ChoiceField
          id="meeting-date"
          label={t("view.meetingAndHistory")}
          value={meeting?.id ?? ""}
          onChange={(id) =>
            router.push(`${path}?meeting=${encodeURIComponent(id)}`)
          }
          options={data.meetings.map((row) => ({
            value: row.id,
            label: t("view.meetingOption", {
              date: formatDate.calendar(row.date),
              time: row.start_time,
              status: t("meetingStatus", { status: row.status }),
            }),
          }))}
        />
      )}
      {data.series && !meeting && (
        <p className="py-6 text-center text-sm text-muted-foreground">
          {t("view.noMeetings")}
        </p>
      )}
      {meeting && (
        <>
          {!readOnly && (
            <div className="flex flex-col gap-2">
              <QuickAdd
                pending={mutation.isPending}
                onAdd={(title, durationMinutes, requestId) =>
                  run({
                    kind: "add",
                    meetingId: meeting.id,
                    requestId,
                    input: {
                      title,
                      durationMinutes,
                      anchorDate: meeting.date,
                      recurrence: { version: 1, kind: "once" },
                    },
                  })
                }
              />
              <div className="flex flex-wrap gap-1">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setModal({ kind: "suggestions" })}
                >
                  {t("view.suggestedAgenda")}
                </Button>
                <Button variant="ghost" size="sm" onClick={() => add()}>
                  {t("view.addRecurring")}
                </Button>
              </div>
            </div>
          )}
          {!data.items.length && (
            <p className="py-6 text-center text-sm text-muted-foreground">
              {readOnly ? t("view.noDiscussions") : t("view.emptyAgenda")}
            </p>
          )}
          <div className="flex flex-col gap-2">
            {data.items.map((item) => (
              <AgendaItem
                key={item.id}
                item={item}
                users={data.users}
                today={data.today}
                readOnly={readOnly}
                pending={mutation.isPending}
                timer={timer}
                onOpen={() => setSelectedId(item.id)}
                onStart={() => start(item)}
                onAssign={(userId) =>
                  void run(
                    { kind: "assign", itemId: item.id, assignment: { kind: "override", userId } },
                    false,
                  )
                }
                onReorder={(target) => reorder(item.id, target)}
                onComplete={() =>
                  void run(
                    {
                      kind: "outcome",
                      itemId: item.id,
                      outcome: "done",
                      decision: item.decision,
                      expectedDecision: item.decision,
                    },
                    false,
                  )
                }
              />
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            {!readOnly && (
              <Button
                variant="ghost"
                size="sm"
                disabled={
                  mutation.isPending ||
                  data.items.filter((item) => item.repeating).length < 2
                }
                onClick={async () => {
                  if (
                    await run(
                      {
                        kind: "save-future-order",
                        meetingId: meeting.id,
                        itemIds: data.items.map((item) => item.id),
                      },
                      false,
                    )
                  )
                    toast.success(t("view.futureOrderSaved"));
                }}
              >
                {t("view.saveFutureOrder")}
              </Button>
            )}
            <div className="ml-auto flex flex-wrap justify-end gap-x-5 gap-y-1 text-sm text-muted-foreground">
              <span>
                {t.rich("view.planned", {
                  minutes: planned,
                  strong: (chunks) => <strong className="text-foreground">{chunks}</strong>,
                })}
              </span>
              <span>
                {t.rich("view.remaining", {
                  minutes: Math.ceil(remainingMs / 60000),
                  strong: (chunks) => <strong className="text-foreground">{chunks}</strong>,
                })}
              </span>
              {finish && <span>{t("view.finishAround", { time: finish })}</span>}
            </div>
          </div>
        </>
      )}
      {selected && (
        <DiscussionDialog
          key={selected.id}
          item={selected}
          data={data}
          readOnly={readOnly}
          pending={mutation.isPending}
          timer={timer}
          onStart={() => start(selected)}
          onSave={(command) => run(command, false)}
          onClose={() => setSelectedId(null)}
          saveError={error}
        />
      )}
      {modal?.kind === "schedule" && (
        <ScheduleDialog
          data={data}
          pending={mutation.isPending}
          onClose={() => setModal(null)}
          onSave={async (command) => {
            await run(command);
          }}
        />
      )}
      {modal?.kind === "suggestions" && (
        <SuggestionsDialog
          kind={data.kind}
          activeSuggestions={data.activeSuggestions}
          pending={mutation.isPending}
          onClose={() => setModal(null)}
          onAdd={async (key) => {
            if (!meeting) return false;
            const action = `${meeting.id}:${key ?? "all"}`;
            const requestId =
              suggestionRequests.current.get(action) ?? crypto.randomUUID();
            suggestionRequests.current.set(action, requestId);
            const saved = await run(
              key
                ? {
                    kind: "add-suggestion",
                    meetingId: meeting.id,
                    suggestionKey: key,
                    requestId,
                  }
                : {
                    kind: "add-all-suggestions",
                    meetingId: meeting.id,
                    requestId,
                  },
              false,
            );
            if (saved) suggestionRequests.current.delete(action);
            return saved;
          }}
        />
      )}
      {modal?.kind === "edit" && meeting && (
        <AgendaEditor
          initial={modal.input}
          editing={false}
          data={data}
          pending={mutation.isPending}
          onClose={() => setModal(null)}
          onSave={async (input) => {
            await run({
              kind: "add",
              meetingId: meeting.id,
              input,
              requestId: modal.requestId,
            });
          }}
        />
      )}
      {meeting &&
        modal &&
        ["close", "cancel", "reschedule"].includes(modal.kind) && (
          <MeetingControlsDialog
            meeting={meeting}
            mode={modal.kind as "close" | "cancel" | "reschedule"}
            pending={mutation.isPending}
            onClose={() => setModal(null)}
            onSave={async (command) => {
              await run(command);
            }}
          />
        )}
    </div>
  );
}
