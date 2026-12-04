"use client";

import { useSundayMutation } from "./use-sunday-mutation";

import Link from "next/link";
import {
  IconArrowLeft,
  IconArrowRight,
  IconChevronRight,
  IconPlus,
} from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type {
  SundayMeeting,
  SundayMeetingMemberHistory,
} from "@/lib/sunday-meetings/types";
import {
  addSundayMeetingAfterLatest as addSundayMeetingAfterLatestAction,
  addSundayMeetingBeforeEarliest as addSundayMeetingBeforeEarliestAction,
  bootstrapSundaySchedule as bootstrapSundayScheduleAction,
} from "./actions";
import { useAppMutation } from "@/lib/actions/use-app-mutation";
import { formatDate, speakerCount } from "./sunday-schedule-format";
import { SundayScheduleGrid } from "./sunday-schedule-grid";
import { ScheduleTableRow } from "./sunday-schedule-table-row";
import { SundayScheduleBoundaryAction } from "./sunday-schedule-boundary-action";
import { SundaySettingsDialog } from "./sunday-settings-dialog";

type ScheduleData = {
  currentSunday: string;
  range: { start: string; end: string };
  contentLocale: string;
  timeZone: string;
  rows: SundayMeeting[];
  hasEarlier: boolean;
  hasLater: boolean;
  showBefore: boolean;
  showAfter: boolean;
  earlierCursor: string;
  laterCursor: string;
};

export function SundayScheduleView({
  schedule,
  members,
}: {
  schedule: ScheduleData;
  members: SundayMeetingMemberHistory[];
}) {
  const { execute: addSundayMeetingAfterLatest } = useAppMutation(
    addSundayMeetingAfterLatestAction,
  );
  const { execute: addSundayMeetingBeforeEarliest } = useAppMutation(
    addSundayMeetingBeforeEarliestAction,
  );
  const { execute: bootstrapSundaySchedule } = useAppMutation(
    bootstrapSundayScheduleAction,
  );

  const { run } = useSundayMutation();
  const speakerColumns = Math.max(3, ...schedule.rows.map(speakerCount));

  return (
    <div
      data-sunday-schedule
      className="flex h-full min-w-0 flex-col gap-2 sm:gap-3"
    >
      <header className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="text-xl font-semibold text-foreground sm:text-2xl">
            Sunday sacrament meeting
          </h1>
          <p className="text-sm text-muted-foreground">
            {formatDate(schedule.range.start)} to{" "}
            {formatDate(schedule.range.end)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {schedule.hasEarlier && (
            <Button variant="outline" size="sm" asChild>
              <Link href={`/meetings/sunday?before=${schedule.earlierCursor}`}>
                <IconArrowLeft data-icon="inline-start" />
                Earlier
              </Link>
            </Button>
          )}
          {schedule.hasLater && (
            <Button variant="outline" size="sm" asChild>
              <Link href={`/meetings/sunday?after=${schedule.laterCursor}`}>
                Later
                <IconArrowRight data-icon="inline-end" />
              </Link>
            </Button>
          )}
          <SundaySettingsDialog
            contentLocale={schedule.contentLocale}
            timeZone={schedule.timeZone}
          />
          <Button size="sm" asChild>
            <Link href="/meetings/sunday/upcoming">
              <span className="sm:hidden">Upcoming meeting</span>
              <span className="hidden sm:inline">Open upcoming meeting</span>
              <IconChevronRight data-icon="inline-end" />
            </Link>
          </Button>
        </div>
      </header>

      {schedule.rows.length === 0 && (
        <Card>
          <CardHeader>
            <CardTitle>No Sunday meetings yet</CardTitle>
            <CardDescription>
              Start the persisted schedule with the ward-local current or
              upcoming Sunday.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              type="button"
              onClick={() =>
                run(
                  bootstrapSundaySchedule,
                  "Could not start the Sunday schedule.",
                )
              }
            >
              <IconPlus data-icon="inline-start" />
              Add current Sunday
            </Button>
          </CardContent>
        </Card>
      )}

      {schedule.rows.length > 0 && (
        <>
          <p
            id="schedule-keyboard-help"
            className="sr-only text-xs text-muted-foreground sm:not-sr-only"
          >
            Use the arrow keys to move. Type to start an entry, or press Enter
            to edit the selected cell.
          </p>
          <SundayScheduleGrid>
            <TableHeader>
              <TableRow>
                <TableHead className="sticky left-0 z-20 bg-background">
                  Date
                </TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Leading</TableHead>
                <TableHead>Organist(s)</TableHead>
                <TableHead>Conductor(s)</TableHead>
                <TableHead>Opening hymn</TableHead>
                <TableHead>Sacrament hymn</TableHead>
                <TableHead>Interlude hymn</TableHead>
                <TableHead>Closing hymn</TableHead>
                <TableHead>Information</TableHead>
                <TableHead>Opening prayer</TableHead>
                <TableHead>Closing prayer</TableHead>
                {Array.from({ length: speakerColumns }, (_, index) => (
                  <TableHead key={index}>Speaker {index + 1}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {schedule.showBefore && (
                <SundayScheduleBoundaryAction
                  colSpan={12 + speakerColumns}
                  accessibleName="Add Sunday before the earliest meeting"
                  action={() => addSundayMeetingBeforeEarliest()}
                  run={run}
                />
              )}
              {schedule.rows.map((row) => (
                <ScheduleTableRow
                  key={row.id}
                  meeting={row}
                  speakerColumns={speakerColumns}
                  members={members}
                  run={run}
                  currentSunday={schedule.currentSunday}
                />
              ))}
              {schedule.showAfter && (
                <SundayScheduleBoundaryAction
                  colSpan={12 + speakerColumns}
                  accessibleName="Add Sunday after the latest meeting"
                  action={() => addSundayMeetingAfterLatest()}
                  run={run}
                />
              )}
            </TableBody>
          </SundayScheduleGrid>
        </>
      )}
    </div>
  );
}
