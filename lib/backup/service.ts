import "server-only";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { prisma } from "@/lib/prisma";
import { packBackup } from "./archive";
import { backupEncryptionKey, databaseFilePath } from "./config";
import { databaseSignature, sha256, snapshotDatabase } from "./database";
import { BackupError, errorDetail } from "./errors";
import { backupFileName, backupsToPrune } from "./file-name";
import {
  readBackupState,
  updateBackupState,
  withRun,
  type BackupReason,
  type BackupRun,
  type BackupTargetResult,
} from "./state";
import { transportFor, type BackupTransport } from "./transports";

const lockGlobal = globalThis as typeof globalThis & {
  wardlyBackupBusy?: boolean;
};

/** One backup or restore at a time per process; others fail fast with `busy`. */
export async function exclusive<T>(operation: () => Promise<T>): Promise<T> {
  if (lockGlobal.wardlyBackupBusy) throw new BackupError("busy");
  lockGlobal.wardlyBackupBusy = true;
  try {
    return await operation();
  } finally {
    lockGlobal.wardlyBackupBusy = false;
  }
}

export function isBackupBusy(): boolean {
  return Boolean(lockGlobal.wardlyBackupBusy);
}

export function withWorkDirectory<T>(
  operation: (directory: string) => Promise<T>,
): Promise<T> {
  const directory = mkdtempSync(join(tmpdir(), "wardly-backup-"));
  return operation(directory).finally(() =>
    rmSync(directory, { recursive: true, force: true }),
  );
}

export type BackupArchive = {
  data: Buffer;
  fileName: string;
  hash: string;
};

/** Snapshot of the live database, compressed and encrypted per configuration. */
export async function createBackupArchive(
  directory: string,
): Promise<BackupArchive> {
  const key = backupEncryptionKey();
  const sqlite = await snapshotDatabase(
    databaseFilePath(),
    join(directory, "snapshot.db"),
  );
  return {
    data: packBackup(sqlite, key),
    fileName: backupFileName(new Date(), Boolean(key)),
    hash: sha256(sqlite),
  };
}

export async function uploadAndPrune(
  transport: BackupTransport,
  file: string,
  name: string,
  retention: number,
): Promise<void> {
  await transport.upload(file, name);
  try {
    const files = await transport.list();
    for (const old of backupsToPrune(
      files.map((entry) => entry.name),
      retention,
    )) {
      await transport.remove(old);
    }
  } catch {
    // The new backup is stored; retention is retried after the next backup.
  }
}

/**
 * Uploads one snapshot to every enabled target and records the run. Returns null
 * when `skipIfUnchanged` finds content identical to the last successful backup.
 */
export async function runBackup(
  wardId: string,
  reason: BackupReason,
  options: { skipIfUnchanged?: boolean; targetIds?: string[] } = {},
): Promise<BackupRun | null> {
  return exclusive(async () => {
    const [targets, setting] = await Promise.all([
      prisma.backup_target.findMany({
        where: {
          ward_id: wardId,
          enabled: true,
          ...(options.targetIds ? { id: { in: options.targetIds } } : {}),
        },
        orderBy: { created_at: "asc" },
      }),
      prisma.backup_setting.findUnique({ where: { ward_id: wardId } }),
    ]);
    if (targets.length === 0) throw new BackupError("noTargets");
    const retention = setting?.retention ?? 14;
    const signature = databaseSignature(databaseFilePath());
    const startedAt = new Date().toISOString();

    return withWorkDirectory(async (directory) => {
      let archive: BackupArchive;
      try {
        archive = await createBackupArchive(directory);
      } catch (error) {
        const run: BackupRun = {
          at: startedAt,
          reason,
          ok: false,
          error: errorDetail(error),
          targets: [],
        };
        updateBackupState((state) => withRun(state, run));
        return run;
      }
      if (
        options.skipIfUnchanged &&
        archive.hash === readBackupState().lastHash
      ) {
        updateBackupState((state) => ({ ...state, lastSignature: signature }));
        return null;
      }
      const file = join(directory, archive.fileName);
      writeFileSync(file, archive.data);

      const results: BackupTargetResult[] = [];
      for (const target of targets) {
        try {
          await uploadAndPrune(
            transportFor(target),
            file,
            archive.fileName,
            retention,
          );
          results.push({ id: target.id, location: target.location, ok: true });
        } catch (error) {
          results.push({
            id: target.id,
            location: target.location,
            ok: false,
            error: errorDetail(error),
          });
        }
      }
      const ok = results.every((result) => result.ok);
      // Content stored on at least one target counts for change detection.
      const stored = results.some((result) => result.ok);
      const run: BackupRun = {
        at: startedAt,
        reason,
        ok,
        fileName: archive.fileName,
        size: archive.data.length,
        targets: results,
      };
      updateBackupState((state) =>
        withRun(
          stored
            ? {
                ...state,
                lastHash: archive.hash,
                lastSignature: signature,
                lastSuccessAt: startedAt,
              }
            : state,
          run,
        ),
      );
      return run;
    });
  });
}

export async function findWardTarget(wardId: string, targetId: unknown) {
  if (typeof targetId !== "string") throw new BackupError("fileNotFound");
  const target = await prisma.backup_target.findFirst({
    where: { id: targetId, ward_id: wardId },
  });
  if (!target) throw new BackupError("fileNotFound");
  return target;
}

/** Backups stored at one target, newest first. */
export async function listTargetBackups(wardId: string, targetId: unknown) {
  const target = await findWardTarget(wardId, targetId);
  const files = await transportFor(target).list();
  return files.sort((a, b) => b.name.localeCompare(a.name));
}
