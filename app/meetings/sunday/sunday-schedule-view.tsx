"use client";

import { useSundayMutation } from "./use-sunday-mutation";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useFormatDate } from "@/components/use-format-date";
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
import { speakerCount } from "./sunday-schedule-format";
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
  const t = useTranslations("sundayMeetings.schedule");
  const { calendar } = useFormatDate();
  const speakerColumns = Math.max(3, ...schedule.rows.map(speakerCount));

  return (
    <div
      data-sunday-schedule
      className="flex h-full min-w-0 flex-col gap-2 sm:gap-3"
    >
      <header className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="text-xl font-semibold text-foreground sm:text-2xl">
            {t("title")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t("range", {
              start: calendar(schedule.range.start, "short"),
              end: calendar(schedule.range.end, "short"),
            })}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {schedule.hasEarlier && (
            <Button variant="outline" size="sm" asChild>
              <Link href={`/meetings/sunday?before=${schedule.earlierCursor}`}>
                <IconArrowLeft data-icon="inline-start" />
                {t("earlier")}
              </Link>
            </Button>
          )}
          {schedule.hasLater && (
            <Button variant="outline" size="sm" asChild>
              <Link href={`/meetings/sunday?after=${schedule.laterCursor}`}>
                {t("later")}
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
              <span className="sm:hidden">{t("upcomingShort")}</span>
              <span className="hidden sm:inline">{t("upcoming")}</span>
              <IconChevronRight data-icon="inline-end" />
            </Link>
          </Button>
        </div>
      </header>

      {schedule.rows.length === 0 && (
        <Card>
          <CardHeader>
            <CardTitle>{t("emptyTitle")}</CardTitle>
            <CardDescription>{t("emptyDescription")}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              type="button"
              onClick={() =>
                run(
                  bootstrapSundaySchedule,
                  t("startFailed"),
                )
              }
            >
              <IconPlus data-icon="inline-start" />
              {t("addCurrent")}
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
            {t("keyboardHelp")}
          </p>
          <SundayScheduleGrid>
            <TableHeader>
              <TableRow>
                <TableHead className="sticky left-0 z-20">{t("columns.date")}</TableHead>
                <TableHead>{t("columns.type")}</TableHead>
                <TableHead>{t("columns.leading")}</TableHead>
                <TableHead>{t("columns.organists")}</TableHead>
                <TableHead>{t("columns.conductors")}</TableHead>
                <TableHead>{t("columns.openingHymn")}</TableHead>
                <TableHead>{t("columns.sacramentHymn")}</TableHead>
                <TableHead>{t("columns.interludeHymn")}</TableHead>
                <TableHead>{t("columns.closingHymn")}</TableHead>
                <TableHead>{t("columns.information")}</TableHead>
                <TableHead>{t("columns.openingPrayer")}</TableHead>
                <TableHead>{t("columns.closingPrayer")}</TableHead>
                {Array.from({ length: speakerColumns }, (_, index) => (
                  <TableHead key={index}>
                    {t("columns.speaker", { number: index + 1 })}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {schedule.showBefore && (
                <SundayScheduleBoundaryAction
                  colSpan={12 + speakerColumns}
                  accessibleName={t("addBefore")}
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
                  accessibleName={t("addAfter")}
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
