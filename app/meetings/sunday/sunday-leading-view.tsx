"use client";

import { useSundayMutation } from "./use-sunday-mutation";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useFormatDate } from "@/components/use-format-date";
import {
  IconArrowLeft,
  IconArrowRight,
} from "@tabler/icons-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { nextSunday, previousSunday } from "@/lib/sunday-meetings/calendar";
import type { loadLeadingSundayMeeting } from "@/lib/sunday-meetings/loaders";
import { SundayLeadingAgenda } from "./sunday-leading-agenda";
import { SundayLeadingParticipants } from "./sunday-leading-participants";
import { SundayAssignmentHistoryDialog } from "./sunday-assignment-history-dialog";

type LeadingData = Awaited<ReturnType<typeof loadLeadingSundayMeeting>>;

export function SundayLeadingView({ data }: { data: LeadingData }) {
  const { meeting } = data;
  const { pending, run } = useSundayMutation();
  const t = useTranslations("sundayMeetings");
  const { calendar } = useFormatDate();
  const typeLabel = t(`meetingTypes.${meeting.type}`);
  const previousDate = previousSunday(meeting.date);
  const nextDate = nextSunday(meeting.date);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <header className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button variant="outline" size="sm" asChild>
            <Link href={`/meetings/sunday/${previousDate}`}>
              <IconArrowLeft data-icon="inline-start" />
              {t("leading.previousSunday")}
            </Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link href={`/meetings/sunday/${nextDate}`}>
              {t("leading.nextSunday")}
              <IconArrowRight data-icon="inline-end" />
            </Link>
          </Button>
        </div>
        <div className="flex flex-col gap-1">
          <p className="text-sm text-muted-foreground">
            {calendar(meeting.date, "long")}
          </p>
          <h1 className="text-2xl font-semibold text-foreground">
            {typeLabel}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <SundayAssignmentHistoryDialog
            members={data.memberHistory}
            today={data.today}
          />
          <Button variant="outline" size="sm" asChild>
            <Link href={`/meetings/sunday/${meeting.date}/leading`}>{t("leading.leadingMode")}</Link>
          </Button>
        </div>
      </header>

      {!data.isLocal ? (
        <Alert>
          <AlertTitle>{t("leading.noLocalAgenda")}</AlertTitle>
          <AlertDescription>
            {t("leading.noLocalAgendaDescription", { type: typeLabel })}
          </AlertDescription>
        </Alert>
      ) : (
        <>
          {!data.isReadyToLead && (
            <Alert>
              <AlertTitle>{t("leading.chooseLeader")}</AlertTitle>
              <AlertDescription>
                {t("leading.chooseLeaderDescription")}
              </AlertDescription>
            </Alert>
          )}

          <SundayLeadingParticipants
            meeting={meeting}
            members={data.memberHistory}
            showSupportText={true}
            supportText={[]}
          />

          <section className="flex flex-col gap-3">
            <h2 className="text-lg font-medium">{t("leading.agenda")}</h2>
            <SundayLeadingAgenda
              taskCandidates={data.taskCandidates}
              pending={pending}
              meeting={meeting}
              members={data.memberHistory}
              showSupportText={true}
              supportText={[]}
              run={run}
            />
          </section>
        </>
      )}
    </div>
  );
}
