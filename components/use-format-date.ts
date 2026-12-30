"use client";

import { useCallback, useContext, useMemo } from "react";
import { useLocale } from "next-intl";
import { DateFormatContext } from "@/components/date-format-provider";
import { formatCalendarDate, formatInstant } from "@/lib/i18n/format-date";
import { DEFAULT_UI_LOCALE, isUiLocale } from "@/lib/i18n/locales";

export function useFormatDate(): {
  calendar(iso: string, style?: "short" | "long"): string;
  instant(date: Date, withTime?: boolean): string;
} {
  const rawLocale = useLocale();
  const locale = isUiLocale(rawLocale) ? rawLocale : DEFAULT_UI_LOCALE;
  const { dateFormat, timeZone } = useContext(DateFormatContext);

  const calendar = useCallback(
    (iso: string, style?: "short" | "long") =>
      formatCalendarDate(iso, { locale, dateFormat, style }),
    [locale, dateFormat],
  );
  const instant = useCallback(
    (date: Date, withTime?: boolean) =>
      formatInstant(date, { locale, dateFormat, timeZone, withTime }),
    [locale, dateFormat, timeZone],
  );

  return useMemo(() => ({ calendar, instant }), [calendar, instant]);
}
