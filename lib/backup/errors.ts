/** Expected backup/restore failure; `code` maps to an `admin.backup.errors` message. */
export type BackupErrorCode =
  | "busy"
  | "noTargets"
  | "notBackup"
  | "encryptedNoKey"
  | "decryptFailed"
  | "tooLarge"
  | "corrupt"
  | "noWard"
  | "newerVersion"
  | "migrateFailed"
  | "schemaMismatch"
  | "invalidLocation"
  | "rcloneUnavailable"
  | "unknownRemote"
  | "fileNotFound"
  | "targetFailed";

export class BackupError extends Error {
  readonly code: BackupErrorCode;

  constructor(code: BackupErrorCode, detail?: string) {
    super(detail ? `${code}: ${detail}` : code);
    this.name = "BackupError";
    this.code = code;
  }
}

/** Short single-line detail for run history; never includes stack traces. */
export function errorDetail(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return message.replace(/\s+/g, " ").trim().slice(0, 300);
}
