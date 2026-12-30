import { englishFallback } from "@/lib/i18n/messages";
import {
  SundayMeetingError,
  type SundayMeetingErrorKey,
  type SundayMeetingErrorValues,
} from "./error.ts";

export { SundayMeetingError };

/** A `SundayMeetingError` whose English message comes from `messages/en.json`. */
export function sundayMeetingError(
  key: SundayMeetingErrorKey,
  values: SundayMeetingErrorValues = {},
): SundayMeetingError {
  const english = englishFallback(key, "sundayMeetings.errors").replace(
    /\{(\w+)\}/g,
    (match, name: string) => (name in values ? String(values[name]) : match),
  );
  return new SundayMeetingError(key, english, values);
}
