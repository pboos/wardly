import type { DateFormat, UiLocale } from "./locales";

type CalendarStyle = "short" | "long";

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

// ICU may emit narrow/regular no-break spaces (e.g. before "AM"); keep output predictable.
function normalizeSpaces(value: string): string {
  return value.replace(/[\u202f\u00a0]/g, " ");
}

export function uses12HourClock(
  locale: UiLocale,
  dateFormat: DateFormat,
): boolean {
  return locale === "en" && (dateFormat === "auto" || dateFormat === "MM/dd/yyyy");
}

function formatNumericDate(
  date: Date,
  locale: UiLocale,
  dateFormat: DateFormat,
  timeZone: string,
): string {
  const formatter = new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone,
  });
  if (dateFormat === "auto") return normalizeSpaces(formatter.format(date));

  const parts = formatter.formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "";
  const dd = part("day");
  const MM = part("month");
  const yyyy = part("year");
  switch (dateFormat) {
    case "dd.MM.yyyy":
      return `${dd}.${MM}.${yyyy}`;
    case "dd/MM/yyyy":
      return `${dd}/${MM}/${yyyy}`;
    case "MM/dd/yyyy":
      return `${MM}/${dd}/${yyyy}`;
    case "yyyy-MM-dd":
      return `${yyyy}-${MM}-${dd}`;
  }
}

function formatLongDate(date: Date, locale: UiLocale, timeZone: string): string {
  return normalizeSpaces(
    new Intl.DateTimeFormat(locale, {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone,
    }).format(date),
  );
}

/** Formats a stored `YYYY-MM-DD` calendar day; never shifts with a time zone. */
export function formatCalendarDate(
  isoDate: string,
  opts: { locale: UiLocale; dateFormat: DateFormat; style?: CalendarStyle },
): string {
  const match = ISO_DATE.exec(isoDate);
  if (!match) return isoDate;
  const date = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])),
  );
  if (Number.isNaN(date.getTime())) return isoDate;
  return opts.style === "long"
    ? formatLongDate(date, opts.locale, "UTC")
    : formatNumericDate(date, opts.locale, opts.dateFormat, "UTC");
}

/** Formats a point in time in the given (ward) time zone. */
export function formatInstant(
  date: Date,
  opts: {
    locale: UiLocale;
    dateFormat: DateFormat;
    timeZone: string;
    withTime?: boolean;
  },
): string {
  const datePart = formatNumericDate(
    date,
    opts.locale,
    opts.dateFormat,
    opts.timeZone,
  );
  if (!opts.withTime) return datePart;

  return `${datePart}, ${formatTime(date, opts.locale, opts.dateFormat, opts.timeZone)}`;
}

/** Formats the time of day of an instant in the given time zone and the user's clock style. */
export function formatTime(
  date: Date,
  locale: UiLocale,
  dateFormat: DateFormat,
  timeZone: string,
): string {
  const twelveHour = uses12HourClock(locale, dateFormat);
  const time = new Intl.DateTimeFormat(locale, {
    hour: twelveHour ? "numeric" : "2-digit",
    minute: "2-digit",
    hourCycle: twelveHour ? "h12" : "h23",
    timeZone,
  }).format(date);
  return normalizeSpaces(time);
}

/** Formats a stored `HH:mm` wall-clock time (e.g. a meeting start) in the user's clock style. */
export function formatTimeOfDay(
  time: string,
  opts: { locale: UiLocale; dateFormat: DateFormat },
): string {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time);
  if (!match) return time;
  const date = new Date(Date.UTC(2000, 0, 1, Number(match[1]), Number(match[2])));
  return formatTime(date, opts.locale, opts.dateFormat, "UTC");
}
