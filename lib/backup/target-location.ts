export type BackupTargetKind = "directory" | "rclone";

export const BACKUP_TARGET_KINDS: readonly BackupTargetKind[] = [
  "directory",
  "rclone",
];

const MAX_LOCATION_LENGTH = 300;
const RCLONE_REMOTE = /^([A-Za-z0-9_][A-Za-z0-9_. -]{0,63}):(.*)$/;

export function isBackupTargetKind(value: unknown): value is BackupTargetKind {
  return BACKUP_TARGET_KINDS.includes(value as BackupTargetKind);
}

/** Relative, forward-slash path without empty, `.` or `..` segments; null when unsafe. */
function normalizeRelativePath(value: string): string | null {
  if (/[\u0000-\u001f\u007f]/.test(value)) return null;
  const trimmed = value.trim().replaceAll("\\", "/");
  if (trimmed.startsWith("/") || /^[A-Za-z]:/.test(trimmed)) return null;
  const segments = trimmed.split("/").filter((segment) => segment !== "");
  if (segments.some((segment) => segment === "." || segment === "..")) {
    return null;
  }
  return segments.join("/");
}

/**
 * Validates a user-entered location. Folders stay relative to BACKUP_DIR; rclone
 * locations must name a configured remote (`name:path`), so on-the-fly backends
 * (`:local:/…`) and option injection (`--…`) are impossible.
 */
export function normalizeTargetLocation(
  kind: BackupTargetKind,
  value: unknown,
): { remote?: string; location: string } | null {
  if (typeof value !== "string" || value.length > MAX_LOCATION_LENGTH) {
    return null;
  }
  if (kind === "directory") {
    const location = normalizeRelativePath(value);
    return location === null ? null : { location };
  }
  const match = RCLONE_REMOTE.exec(value.trim());
  if (!match) return null;
  const remote = match[1].trim();
  const path = normalizeRelativePath(match[2]);
  if (!remote || path === null) return null;
  return { remote, location: `${remote}:${path}` };
}
