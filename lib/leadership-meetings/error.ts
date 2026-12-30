import type { Messages } from "@/lib/i18n/messages";

export type LeadershipErrorKey = keyof Messages["leadershipMeetings"]["errors"];
export type LeadershipErrorValues = Record<string, string | number>;

/**
 * Expected leadership meeting failure. `message` stays English for logs and tests;
 * actions translate `key` with `values` via `leadershipMeetings.errors`.
 * Client-safe: callers supply the English text (see `leadershipError` for server code).
 */
export class LeadershipError extends Error {
  readonly key: LeadershipErrorKey;
  readonly values: LeadershipErrorValues;

  constructor(key: LeadershipErrorKey, english: string, values: LeadershipErrorValues = {}) {
    super(english);
    this.name = "LeadershipError";
    this.key = key;
    this.values = values;
  }
}
