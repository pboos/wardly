import type { Messages } from "@/lib/i18n/messages";

export type SundayMeetingErrorKey = keyof Messages["sundayMeetings"]["errors"];
export type SundayMeetingErrorValues = Record<string, string | number>;

/**
 * Expected Sunday meeting failure. `message` stays English for logs and tests;
 * actions translate `key` with `values` via `sundayMeetings.errors`.
 * Client-safe: callers supply the English text (see `sundayMeetingError` for server code).
 */
export class SundayMeetingError extends Error {
  readonly key: SundayMeetingErrorKey;
  readonly values: SundayMeetingErrorValues;

  constructor(
    key: SundayMeetingErrorKey,
    english: string,
    values: SundayMeetingErrorValues = {},
  ) {
    super(english);
    this.name = "SundayMeetingError";
    this.key = key;
    this.values = values;
  }
}
