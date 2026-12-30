"use client";
import { useCallback } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { CalendarRule } from "@/lib/leadership-meetings/calendar";

const WEEKDAY_KEYS = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
] as const;
const ORDINAL_KEYS = ["first", "second", "third", "fourth", "fifth"] as const;

/** Localized weekday name; 2023-01-01 was a Sunday. */
export function weekdayName(locale: string, weekday: number) {
  return new Intl.DateTimeFormat(locale, { weekday: "long", timeZone: "UTC" }).format(
    new Date(Date.UTC(2023, 0, 1 + weekday)),
  );
}

/** Translated recurrence label; `ruleLabel` in calendar.ts stays English for stored content. */
export function useRuleLabel() {
  const t = useTranslations("leadershipMeetings.rule");
  const locale = useLocale();
  return useCallback(
    (rule: CalendarRule): string => {
      switch (rule.kind) {
        case "once":
          return t("once");
        case "every_meeting":
          return t("everyMeeting");
        case "weeks":
          return t("weeks", {
            interval: rule.interval,
            weekday: weekdayName(locale, rule.weekday),
          });
        case "months":
          return t("months", { interval: rule.interval, day: rule.day });
        case "ordinal":
          return t("ordinal", {
            interval: rule.interval,
            ordinal: rule.ordinal === -1 ? "last" : ORDINAL_KEYS[rule.ordinal - 1],
            weekdayKey: WEEKDAY_KEYS[rule.weekday],
            weekday: weekdayName(locale, rule.weekday),
          });
        case "annual":
          return t("annual", {
            date: new Intl.DateTimeFormat(locale, {
              month: "long",
              day: "numeric",
              timeZone: "UTC",
            }).format(new Date(Date.UTC(2000, rule.month - 1, rule.day))),
          });
      }
    },
    [t, locale],
  );
}
