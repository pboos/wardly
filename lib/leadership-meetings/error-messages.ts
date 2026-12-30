import { englishFallback } from "@/lib/i18n/messages";
import {
  LeadershipError,
  type LeadershipErrorKey,
  type LeadershipErrorValues,
} from "./error";

export { LeadershipError };

/** A `LeadershipError` whose English message comes from `messages/en.json`. */
export function leadershipError(
  key: LeadershipErrorKey,
  values: LeadershipErrorValues = {},
): LeadershipError {
  const english = englishFallback(key, "leadershipMeetings.errors").replace(
    /\{(\w+)\}/g,
    (match, name: string) => (name in values ? String(values[name]) : match),
  );
  return new LeadershipError(key, english, values);
}
