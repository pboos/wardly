export type BackupSchedule = "off" | "hourly" | "daily" | "weekly" | "on_change";

export const BACKUP_SCHEDULES: readonly BackupSchedule[] = [
  "off",
  "hourly",
  "daily",
  "weekly",
  "on_change",
];

/** Minimum gap between change-triggered backups, so a busy editing session uploads once. */
export const ON_CHANGE_MIN_INTERVAL_MS = 15 * 60 * 1000;
/** Wait after a failed scheduled backup before retrying the same slot. */
export const RETRY_AFTER_FAILURE_MS = 15 * 60 * 1000;

export function isBackupSchedule(value: unknown): value is BackupSchedule {
  return BACKUP_SCHEDULES.includes(value as BackupSchedule);
}

type LocalParts = { date: string; weekday: number; time: string };

function localParts(now: Date, timeZone: string): LocalParts {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      weekday: "short",
      hourCycle: "h23",
    })
      .formatToParts(now)
      .map((part) => [part.type, part.value]),
  );
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    weekday: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(
      parts.weekday,
    ),
    time: `${parts.hour}:${parts.minute}`,
  };
}

function minusDays(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d - days)).toISOString().slice(0, 10);
}

/**
 * Identifier of the most recent scheduled occurrence at or before `now` in the
 * ward's time zone; a backup is due when it differs from the last completed slot.
 * Returns null for schedules without fixed slots (off, on_change).
 */
export function scheduledSlot(
  setting: { schedule: string; time: string; weekday: number },
  now: Date,
  timeZone: string,
): string | null {
  const local = localParts(now, timeZone);
  switch (setting.schedule) {
    case "hourly":
      return `h:${local.date}T${local.time.slice(0, 2)}`;
    case "daily":
      return `d:${local.time >= setting.time ? local.date : minusDays(local.date, 1)}`;
    case "weekly": {
      let daysBack = (local.weekday - setting.weekday + 7) % 7;
      if (daysBack === 0 && local.time < setting.time) daysBack = 7;
      return `w:${minusDays(local.date, daysBack)}`;
    }
    default:
      return null;
  }
}

export function isOnChangeDue(
  state: { lastSignature?: string; lastSuccessAt?: string },
  signature: string,
  now: Date,
): boolean {
  if (state.lastSignature === signature) return false;
  if (!state.lastSuccessAt) return true;
  return (
    now.getTime() - new Date(state.lastSuccessAt).getTime() >=
    ON_CHANGE_MIN_INTERVAL_MS
  );
}
