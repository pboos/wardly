import { dirname, isAbsolute, join, resolve } from "node:path";

export const MIN_ENCRYPTION_KEY_LENGTH = 16;
/** Upper bound for an uploaded or downloaded backup and its decompressed database. */
export const MAX_BACKUP_BYTES = 512 * 1024 * 1024;

/** Absolute path of the live SQLite file; the adapter resolves relative paths from the working directory. */
export function databaseFilePath(url = process.env.DATABASE_URL ?? ""): string {
  if (!url.startsWith("file:")) {
    throw new Error("Backups require a file: DATABASE_URL.");
  }
  const path = url.slice("file:".length);
  return isAbsolute(path) ? path : resolve(process.cwd(), path);
}

/** Folder targets live below this root, e.g. a mounted NFS/SMB share or a synced cloud folder. */
export function backupRoot(): string {
  const configured = process.env.BACKUP_DIR?.trim();
  return configured
    ? resolve(configured)
    : join(dirname(databaseFilePath()), "backups");
}

/** Local folder for automatic safety copies taken before a restore. */
export function preRestoreDirectory(): string {
  return join(dirname(databaseFilePath()), "backups-pre-restore");
}

/** Run history stays next to the database (not in it), so it never counts as a change. */
export function backupStatePath(): string {
  return join(dirname(databaseFilePath()), "backup-state.json");
}

export function backupEncryptionKey(): string | null {
  const key = process.env.BACKUP_ENCRYPTION_KEY?.trim();
  if (!key) return null;
  if (key.length < MIN_ENCRYPTION_KEY_LENGTH) {
    throw new Error(
      `BACKUP_ENCRYPTION_KEY must be at least ${MIN_ENCRYPTION_KEY_LENGTH} characters.`,
    );
  }
  return key;
}

export function rcloneBinary(): string {
  return process.env.RCLONE_BINARY?.trim() || "rclone";
}
