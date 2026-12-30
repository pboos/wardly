"use client";
import { useCallback, useContext } from "react";
import { useLocale } from "next-intl";
import { DateFormatContext } from "@/components/date-format-provider";
import { formatTime } from "@/lib/i18n/format-date";
import { DEFAULT_UI_LOCALE, isUiLocale } from "@/lib/i18n/locales";

/** Formats a time of day in the user's locale and clock preference. */
export function useClockTime() {
  const rawLocale = useLocale();
  const locale = isUiLocale(rawLocale) ? rawLocale : DEFAULT_UI_LOCALE;
  const { dateFormat } = useContext(DateFormatContext);
  return useCallback(
    (date: Date, timeZone: string) =>
      formatTime(date, locale, dateFormat, timeZone),
    [locale, dateFormat],
  );
}
