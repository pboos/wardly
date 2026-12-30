"use client";
import { useRef, useState } from "react";
import {
  CheckCircle2,
  Circle,
  GripVertical,
  ListTodo,
  Play,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { UserAssignee } from "@/components/user-assignee";
import { UserAvatar } from "@/components/user-avatar";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { AgendaRow } from "@/lib/leadership-meetings/loaders";
import { useTranslations } from "next-intl";
import { useRuleLabel } from "./use-rule-label";
import { outcomeKey } from "./outcome-key";
import { formatTimer, type MeetingTimer } from "./use-meeting-timer";
export function AgendaItem({
  item,
  readOnly,
  pending,
  timer,
  onOpen,
  onStart,
  onReorder,
  onComplete,
  onAssign,
  today,
  users,
}: {
  item: AgendaRow;
  readOnly: boolean;
  pending: boolean;
  timer: MeetingTimer;
  onOpen: () => void;
  onComplete: () => void;
  onAssign: (userId: string | null) => void;
  onStart: () => void;
  onReorder: (target: string | -1 | 1) => void;
  today: string;
  users: { id: string; name: string }[];
}) {
  const t = useTranslations("leadershipMeetings");
  const ruleLabel = useRuleLabel();
  const [dragging, setDragging] = useState(false);
  const target = useRef<string | null>(null);
  const running = timer.runningId === item.id;
  const unresolved = item.outcome === "pending";
  const assignee = users.find((user) => user.id === item.assignedUserId);
  return (
    <div
      data-agenda-id={item.id}
      role="group"
      aria-label={item.title}
      onClick={onOpen}
      className={cn(
        "flex cursor-pointer items-center gap-1 rounded-lg border bg-card px-1 py-2 sm:gap-2 sm:px-3",
        running && "ring-2 ring-primary",
        dragging && "opacity-50",
      )}
    >
      <div className="flex shrink-0 flex-col sm:flex-row sm:items-center sm:gap-2">
        <Button
          variant="ghost"
          size="icon-sm"
          disabled={readOnly || pending}
          aria-label={t("item.reorder", { title: item.title })}
          className="shrink-0 touch-none cursor-grab"
          onClick={(event) => event.stopPropagation()}
          onKeyDown={(event) => {
            if (event.key === "ArrowUp" || event.key === "ArrowDown") {
              event.preventDefault();
              onReorder(event.key === "ArrowUp" ? -1 : 1);
            }
          }}
          onPointerDown={(event) => {
            event.preventDefault();
            event.stopPropagation();
            event.currentTarget.setPointerCapture(event.pointerId);
            target.current = null;
            setDragging(true);
          }}
          onPointerMove={(event) => {
            if (!dragging) return;
            target.current =
              document
                .elementFromPoint(event.clientX, event.clientY)
                ?.closest<HTMLElement>("[data-agenda-id]")?.dataset.agendaId ??
              null;
          }}
          onPointerUp={(event) => {
            event.stopPropagation();
            setDragging(false);
            if (target.current && target.current !== item.id)
              onReorder(target.current);
            target.current = null;
          }}
          onPointerCancel={() => {
            setDragging(false);
            target.current = null;
          }}
        >
          <GripVertical />
        </Button>
        <Button
          size="icon-sm"
          variant="ghost"
          disabled={pending}
          aria-label={t(unresolved && !readOnly ? "item.markDone" : "item.discuss", { title: item.title })}
          onClick={(event) => {
            event.stopPropagation();
            if (unresolved && !readOnly) onComplete();
            else onOpen();
          }}
        >
          {unresolved ? <Circle /> : <CheckCircle2 />}
        </Button>
      </div>
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">
        <Button
          variant="ghost"
          className="h-auto min-w-0 max-w-full justify-start whitespace-normal break-words [overflow-wrap:anywhere] px-0 py-1 text-left"
          onClick={(event) => {
            event.stopPropagation();
            onOpen();
          }}
        >
          {item.title}
        </Button>
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          {item.repeating && <span>{ruleLabel(item.recurrence)}</span>}
          {!unresolved && (
            <span>
              {t(`outcome.${outcomeKey(item.outcome)}`)}
            </span>
          )}
          {unresolved && item.dueDates.some((date) => date < today) && (
            <Badge variant="destructive">{t("item.overdue")}</Badge>
          )}
          {running && (
            <span className="font-mono text-primary tabular-nums">
              {formatTimer(timer.remainingMs(item.id, item.durationMinutes))}
            </span>
          )}
        </div>
      </div>
      {item.tasks.length > 0 && (
        <Button variant="ghost" size="icon-sm"
          className="shrink-0"
          aria-label={t("item.tasks", { count: item.tasks.length, title: item.title })}
          onClick={(event) => { event.stopPropagation(); onOpen(); }}>
          <span className="inline-flex items-center gap-0.5 text-xs"><ListTodo className="size-3" />{item.tasks.length}</span>
        </Button>
      )}
      <span className="w-10 shrink-0 text-right text-xs text-muted-foreground tabular-nums sm:w-12">
        {t("minutes", { minutes: item.durationMinutes + timer.extension(item.id) })}
      </span>
      <div className="flex w-6 shrink-0 justify-center">
        {!readOnly && unresolved ? (
          <UserAssignee
            items={users.map((user) => ({ value: user.id, label: user.name }))}
            value={item.assignedUserId}
            name={assignee?.name}
            onChange={onAssign}
            disabled={pending}
            label={t(item.assignedUserId ? "item.changeAssignee" : "item.assignUser", { title: item.title })}
          />
        ) : assignee ? (
          <span title={assignee.name} aria-label={t("item.assignedTo", { name: assignee.name })}>
            <UserAvatar name={assignee.name} size="sm" />
          </span>
        ) : null}
      </div>
      <div className="w-8 shrink-0">
        {!readOnly && unresolved && (
          <Button size="icon-sm" disabled={pending}
            aria-label={t(running ? "item.open" : "item.start", { title: item.title })}
            onClick={(event) => { event.stopPropagation(); onStart(); }}>
            <Play />
          </Button>
        )}
      </div>
    </div>
  );
}
