"use client";

import { useTranslations } from "next-intl";
import { useFormatDate } from "@/components/use-format-date";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { SundayMeetingMemberHistory } from "@/lib/sunday-meetings/types";

export function AssignmentHistoryCard({
  members,
}: {
  members: SundayMeetingMemberHistory[];
}) {
  const t = useTranslations("sundayMeetings.historyCard");
  const { calendar } = useFormatDate();
  const date = (value: { date: string } | null | undefined, fallback: string) =>
    value ? calendar(value.date, "short") : fallback;
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("title")}</CardTitle>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col divide-y divide-border">
          {members.map((member) => (
            <div
              key={member.id}
              className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
            >
              <span className="text-sm font-medium">{member.name}</span>
              <span className="text-sm text-muted-foreground">
                {t("past", {
                  talk: date(member.lastTalk, t("never")),
                  prayer: date(member.lastPrayer, t("never")),
                })}
              </span>
              <span className="text-sm text-muted-foreground">
                {t("upcoming", {
                  date: date(member.nextTalk ?? member.nextPrayer, t("none")),
                })}
              </span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
