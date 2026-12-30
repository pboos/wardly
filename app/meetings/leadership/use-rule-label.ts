"use client";
import { useCallback } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { CalendarRule } from "@/lib/leadership-meetings/calendar";
import {
  formatRuleLabel,
  type LeadershipTranslate,
} from "@/lib/leadership-meetings/rule-label";

export { weekdayName } from "@/lib/leadership-meetings/rule-label";

/** Translated recurrence label in the user's UI language. */
export function useRuleLabel() {
  const t = useTranslations("leadershipMeetings");
  const locale = useLocale();
  return useCallback(
    (rule: CalendarRule): string =>
      formatRuleLabel(rule, t as unknown as LeadershipTranslate, locale),
    [t, locale],
  );
}
