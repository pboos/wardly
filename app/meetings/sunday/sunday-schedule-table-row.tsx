"use client";

import Link from "next/link";
import { ScheduleCell } from "./sunday-schedule-cell";
import { TableRow } from "@/components/ui/table";
import type {
  SundayMeeting,
  SundayMeetingMemberHistory,
} from "@/lib/sunday-meetings/types";
import { isLocalMeetingType } from "@/lib/sunday-meetings/types";
import { getSundayScheduleDisplayState } from "@/lib/sunday-meetings/schedule";
import { cn } from "@/lib/utils";
import { updateSundayMeetingType as updateSundayMeetingTypeAction } from "./actions";
import { useAppMutation } from "@/lib/actions/use-app-mutation";
import { EmptyCell } from "./sunday-empty-cell";
import { HymnCell } from "./sunday-hymn-cell";
import { InformationCell } from "./sunday-information-cell";
import { LeaderPicker } from "./sunday-leader-picker";
import { MeetingPeopleCell } from "./sunday-meeting-people-cell";
import { MeetingTypePicker } from "./sunday-meeting-type-picker";
import { PrayerCell } from "./sunday-prayer-cell";
import { SpeakerCell } from "./sunday-speaker-cell";
import { formatDate } from "./sunday-schedule-format";

/** One Sunday in the shared desktop and mobile planner. */
export function ScheduleTableRow({
  meeting,
  speakerColumns,
  members,
  run,
  currentSunday,
}: {
  meeting: SundayMeeting;
  speakerColumns: number;
  members: SundayMeetingMemberHistory[];
  run: (action: () => Promise<unknown>, errorMessage: string) => void;
  currentSunday: string;
}) {
  const { execute: updateSundayMeetingType } = useAppMutation(
    updateSundayMeetingTypeAction,
  );

  const local = isLocalMeetingType(meeting.type);
  const displayState = getSundayScheduleDisplayState(
    meeting.type,
    meeting.date,
    currentSunday,
  );
  const rowClassName = cn(
    "group",
    displayState.hasSubtleFill && "bg-accent/60 hover:bg-accent/60",
    displayState.isCurrent &&
      "bg-current-sunday font-bold hover:bg-current-sunday [&_button]:font-bold [&_[data-slot=badge]]:font-bold",
  );
  const dateCellClassName = cn(
    "sticky left-0 z-10 w-(--date-width) min-w-(--date-width) max-w-(--date-width)",
    displayState.isCurrent
      ? "bg-inherit"
      : cn(
          "bg-background font-medium group-hover:bg-muted",
          displayState.hasSubtleFill && "bg-accent group-hover:bg-accent",
        ),
  );

  return (
    <TableRow className={rowClassName}>
      <ScheduleCell className={dateCellClassName}>
        <Link
          className="underline-offset-4 hover:underline"
          href={`/meetings/sunday/${meeting.date}`}
        >
          <time dateTime={meeting.date}>
            <span className="sm:hidden">{formatDate(meeting.date, true)}</span>
            <span className="hidden sm:inline">{formatDate(meeting.date)}</span>
          </time>
        </Link>
      </ScheduleCell>
      <ScheduleCell>
        <MeetingTypePicker
          meeting={meeting}
          onChange={(type) =>
            run(
              () => updateSundayMeetingType(meeting.id, type),
              "Could not update meeting type.",
            )
          }
        />
      </ScheduleCell>
      <ScheduleCell>
        {local ? (
          <LeaderPicker meeting={meeting} members={members} />
        ) : (
          <EmptyCell />
        )}
      </ScheduleCell>
      <ScheduleCell>
        {local ? (
          <MeetingPeopleCell
            meeting={meeting}
            role="organist"
            members={members}
          />
        ) : (
          <EmptyCell />
        )}
      </ScheduleCell>
      <ScheduleCell>
        {local ? (
          <MeetingPeopleCell
            meeting={meeting}
            role="music_conductor"
            members={members}
          />
        ) : (
          <EmptyCell />
        )}
      </ScheduleCell>
      <ScheduleCell>
        <HymnCell meeting={meeting} slot="opening_hymn" />
      </ScheduleCell>
      <ScheduleCell>
        <HymnCell meeting={meeting} slot="sacrament_hymn" />
      </ScheduleCell>
      <ScheduleCell>
        <HymnCell meeting={meeting} slot="interlude" />
      </ScheduleCell>
      <ScheduleCell>
        <HymnCell meeting={meeting} slot="closing_hymn" />
      </ScheduleCell>
      <ScheduleCell>
        {local ? <InformationCell meeting={meeting} /> : <EmptyCell />}
      </ScheduleCell>
      <ScheduleCell>
        <PrayerCell meeting={meeting} slot="opening_prayer" members={members} />
      </ScheduleCell>
      <ScheduleCell>
        <PrayerCell meeting={meeting} slot="closing_prayer" members={members} />
      </ScheduleCell>
      {Array.from({ length: speakerColumns }, (_, index) => (
        <ScheduleCell key={index}>
          <SpeakerCell
            meeting={meeting}
            index={index}
            local={local}
            members={members}
          />
        </ScheduleCell>
      ))}
    </TableRow>
  );
}
