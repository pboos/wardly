export const BACKUP_FILE_PATTERN =
  /^wardly-(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})Z\.db\.gz(\.enc)?$/;

const pad = (value: number) => String(value).padStart(2, "0");

/** UTC timestamped names sort chronologically and are the only files retention may delete. */
export function backupFileName(date: Date, encrypted: boolean): string {
  const stamp =
    `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}` +
    `-${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`;
  return `wardly-${stamp}.db.gz${encrypted ? ".enc" : ""}`;
}

export function parseBackupFileName(
  name: string,
): { createdAt: Date; encrypted: boolean } | null {
  const match = BACKUP_FILE_PATTERN.exec(name);
  if (!match) return null;
  const [, y, mo, d, h, mi, s, enc] = match;
  const createdAt = new Date(Date.UTC(+y, +mo - 1, +d, +h, +mi, +s));
  if (Number.isNaN(createdAt.getTime())) return null;
  return { createdAt, encrypted: Boolean(enc) };
}

/** Names of backups beyond the newest `keep`; files not named like backups are never selected. */
export function backupsToPrune(names: string[], keep: number): string[] {
  return names
    .filter((name) => parseBackupFileName(name))
    .sort()
    .reverse()
    .slice(Math.max(keep, 1));
}
