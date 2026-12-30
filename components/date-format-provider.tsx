"use client";

import { createContext, useMemo, type ReactNode } from "react";
import type { DateFormat } from "@/lib/i18n/locales";

export type DateFormatSettings = {
  dateFormat: DateFormat;
  timeZone: string;
};

export const DateFormatContext = createContext<DateFormatSettings>({
  dateFormat: "auto",
  timeZone: "UTC",
});

export function DateFormatProvider({
  dateFormat,
  timeZone,
  children,
}: DateFormatSettings & { children: ReactNode }) {
  const value = useMemo(() => ({ dateFormat, timeZone }), [dateFormat, timeZone]);
  return (
    <DateFormatContext.Provider value={value}>{children}</DateFormatContext.Provider>
  );
}
