const OUTCOMES = ["pending", "done", "continued", "deferred", "skipped", "removed"] as const;
export type OutcomeKey = (typeof OUTCOMES)[number];

/** Message key under `leadershipMeetings.outcome` for a stored agenda outcome. */
export function outcomeKey(outcome: string): OutcomeKey {
  return (OUTCOMES as readonly string[]).includes(outcome)
    ? (outcome as OutcomeKey)
    : "skipped";
}
