import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { backupStatePath } from "./config";

export type BackupReason = "manual" | "scheduled" | "change" | "pre_restore" | "restore";

export type BackupTargetResult = {
  id?: string;
  location: string;
  ok: boolean;
  error?: string;
};

export type BackupRun = {
  at: string;
  reason: BackupReason;
  ok: boolean;
  fileName?: string;
  size?: number;
  error?: string;
  targets: BackupTargetResult[];
};

export type BackupState = {
  lastSlot?: string;
  lastSignature?: string;
  lastHash?: string;
  lastSuccessAt?: string;
  retryAfter?: string;
  /** Scheduled slot whose upload failed on some targets; retries go only to those. */
  pendingSlot?: string;
  pendingTargets?: string[];
  runs: BackupRun[];
};

const MAX_RUNS = 20;

export function readBackupState(path = backupStatePath()): BackupState {
  try {
    const parsed = JSON.parse(readFileSync(path, "utf8"));
    return { ...parsed, runs: Array.isArray(parsed.runs) ? parsed.runs : [] };
  } catch {
    return { runs: [] };
  }
}

/** Atomic replace, so a crash never leaves a truncated history file. */
export function writeBackupState(
  state: BackupState,
  path = backupStatePath(),
): void {
  mkdirSync(dirname(path), { recursive: true });
  const temporary = `${path}.tmp`;
  writeFileSync(temporary, JSON.stringify(state, null, 2));
  renameSync(temporary, path);
}

export function updateBackupState(
  update: (state: BackupState) => BackupState,
  path = backupStatePath(),
): BackupState {
  const next = update(readBackupState(path));
  writeBackupState(next, path);
  return next;
}

export function withRun(state: BackupState, run: BackupRun): BackupState {
  return { ...state, runs: [run, ...state.runs].slice(0, MAX_RUNS) };
}
