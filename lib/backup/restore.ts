import "server-only";
import { execFile } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";
import Database from "better-sqlite3";
import { unpackBackup } from "./archive";
import {
  backupEncryptionKey,
  databaseFilePath,
  preRestoreDirectory,
} from "./config";
import {
  appliedMigrations,
  inspectBackupDatabase,
  replaceDatabase,
  schemaSignature,
} from "./database";
import { BackupError, errorDetail } from "./errors";
import {
  createBackupArchive,
  exclusive,
  findWardTarget,
  uploadAndPrune,
  withWorkDirectory,
} from "./service";
import { updateBackupState, withRun } from "./state";
import { folderTransport, transportFor } from "./transports";

const run = promisify(execFile);
const PRE_RESTORE_KEEP = 5;

/** Brings an older backup up to the running schema in its temporary copy. */
async function migrateCandidate(path: string): Promise<void> {
  try {
    await run(
      process.execPath,
      [
        join(process.cwd(), "node_modules", "prisma", "build", "index.js"),
        "migrate",
        "deploy",
      ],
      {
        cwd: process.cwd(),
        env: { ...process.env, DATABASE_URL: `file:${path}` },
        timeout: 120_000,
        windowsHide: true,
      },
    );
  } catch {
    throw new BackupError("migrateFailed");
  }
}

function liveSchema(livePath: string) {
  const live = new Database(livePath, { readonly: true, fileMustExist: true });
  try {
    return {
      migrations: appliedMigrations(live),
      schema: schemaSignature(live),
    };
  } finally {
    live.close();
  }
}

/**
 * Validates `data` in a temporary copy (decrypt, decompress, integrity, exactly
 * one ward, known migrations, migrate if older, identical schema), keeps a local
 * safety copy of the current database, then replaces the live database.
 */
export async function restoreBackup(
  data: Buffer,
  source: string,
): Promise<void> {
  const startedAt = new Date().toISOString();
  try {
    await exclusive(() =>
      withWorkDirectory(async (directory) => {
        const candidate = join(directory, "restore.db");
        writeFileSync(candidate, unpackBackup(data, backupEncryptionKey()));
        const inspection = inspectBackupDatabase(candidate);
        if (inspection.wardCount !== 1) throw new BackupError("noWard");

        const livePath = databaseFilePath();
        const live = liveSchema(livePath);
        if (
          inspection.migrations.some(
            (migration) => !live.migrations.includes(migration),
          )
        ) {
          throw new BackupError("newerVersion");
        }
        if (inspection.migrations.length < live.migrations.length) {
          await migrateCandidate(candidate);
        }
        const restored = new Database(candidate, { readonly: true });
        const restoredSchema = schemaSignature(restored);
        restored.close();
        if (restoredSchema !== live.schema) {
          throw new BackupError("schemaMismatch");
        }

        const safety = await createBackupArchive(directory);
        const safetyFile = join(directory, safety.fileName);
        writeFileSync(safetyFile, safety.data);
        await uploadAndPrune(
          folderTransport(preRestoreDirectory()),
          safetyFile,
          safety.fileName,
          PRE_RESTORE_KEEP,
        );

        await replaceDatabase(candidate, livePath);
      }),
    );
  } catch (error) {
    if (!(error instanceof BackupError && error.code === "busy")) {
      updateBackupState((state) =>
        withRun(state, {
          at: startedAt,
          reason: "restore",
          ok: false,
          fileName: source,
          error: errorDetail(error),
          targets: [],
        }),
      );
    }
    throw error;
  }
  // Content changed wholesale: the next change-triggered backup must not be skipped.
  updateBackupState((state) =>
    withRun(
      { ...state, lastHash: undefined, lastSignature: undefined },
      {
        at: startedAt,
        reason: "restore",
        ok: true,
        fileName: source,
        targets: [{ location: preRestoreDirectory(), ok: true }],
      },
    ),
  );
}

/** Downloads a listed backup from a ward target and restores it. */
export async function restoreFromTarget(
  wardId: string,
  targetId: unknown,
  name: string,
): Promise<void> {
  const target = await findWardTarget(wardId, targetId);
  const data = await withWorkDirectory(async (directory) => {
    const file = join(directory, "download");
    await transportFor(target).download(name, file);
    return readFileSync(file);
  });
  await restoreBackup(data, `${target.location}/${name}`);
}
