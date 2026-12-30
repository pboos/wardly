import type { CalendarRule } from "./calendar";

/** Translator scoped to `leadershipMeetings`; keys are relative to that namespace. */
export type LeadershipTranslate = (
  key: string,
  values?: Record<string, string | number>,
) => string;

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

/** Recurrence label from the `leadershipMeetings.rule` messages; names come from Intl. */
export function formatRuleLabel(
  rule: CalendarRule,
  t: LeadershipTranslate,
  locale: string,
): string {
  switch (rule.kind) {
    case "once":
      return t("rule.once");
    case "every_meeting":
      return t("rule.everyMeeting");
    case "weeks":
      return t("rule.weeks", {
        interval: rule.interval,
        weekday: weekdayName(locale, rule.weekday),
      });
    case "months":
      return t("rule.months", { interval: rule.interval, day: rule.day });
    case "ordinal":
      return t("rule.ordinal", {
        interval: rule.interval,
        ordinal: rule.ordinal === -1 ? "last" : ORDINAL_KEYS[rule.ordinal - 1],
        weekdayKey: WEEKDAY_KEYS[rule.weekday],
        weekday: weekdayName(locale, rule.weekday),
      });
    case "annual":
      return t("rule.annual", {
        date: new Intl.DateTimeFormat(locale, {
          month: "long",
          day: "numeric",
          timeZone: "UTC",
        }).format(new Date(Date.UTC(2000, rule.month - 1, rule.day))),
      });
  }
}
