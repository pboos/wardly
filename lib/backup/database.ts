import { createHash } from "node:crypto";
import { readFileSync, statSync } from "node:fs";
import Database from "better-sqlite3";
import { BackupError } from "./errors";

/** Consistent copy of a live database via SQLite's online backup API. */
export async function snapshotDatabase(
  sourcePath: string,
  destinationPath: string,
): Promise<Buffer> {
  const source = new Database(sourcePath, {
    readonly: true,
    fileMustExist: true,
  });
  try {
    await source.backup(destinationPath);
  } finally {
    source.close();
  }
  return readFileSync(destinationPath);
}

export function sha256(data: Buffer): string {
  return createHash("sha256").update(data).digest("hex");
}

/** Cheap change detector: the database and its journal/WAL change on every write. */
export function databaseSignature(path: string): string {
  return [path, `${path}-wal`]
    .map((file) => {
      try {
        const stat = statSync(file);
        return `${stat.size}:${stat.mtimeMs}`;
      } catch {
        return "-";
      }
    })
    .join("|");
}

/** Schema objects (tables, indexes, triggers, views) that must match exactly before a restore. */
export function schemaSignature(db: Database.Database): string {
  const rows = db
    .prepare(
      "SELECT type, name, tbl_name, sql FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' ORDER BY type, name",
    )
    .all();
  return JSON.stringify(rows);
}

export function appliedMigrations(db: Database.Database): string[] {
  try {
    return (
      db
        .prepare(
          "SELECT migration_name FROM _prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL ORDER BY migration_name",
        )
        .all() as { migration_name: string }[]
    ).map((row) => row.migration_name);
  } catch {
    return [];
  }
}

export type BackupInspection = {
  migrations: string[];
  wardCount: number;
};

/** Read-only checks of an unpacked backup before anything touches the live database. */
export function inspectBackupDatabase(path: string): BackupInspection {
  let db: Database.Database;
  try {
    db = new Database(path, { readonly: true, fileMustExist: true });
  } catch {
    throw new BackupError("corrupt");
  }
  try {
    db.unsafeMode(false);
    let integrity: unknown;
    try {
      integrity = db.pragma("integrity_check", { simple: true });
    } catch {
      throw new BackupError("corrupt");
    }
    if (integrity !== "ok") throw new BackupError("corrupt");
    const migrations = appliedMigrations(db);
    if (migrations.length === 0) throw new BackupError("notBackup");
    let wardCount = 0;
    try {
      wardCount = (
        db.prepare("SELECT COUNT(*) AS count FROM ward").get() as {
          count: number;
        }
      ).count;
    } catch {
      throw new BackupError("notBackup");
    }
    return { migrations, wardCount };
  } finally {
    db.close();
  }
}

/** Copy a validated database over the live file; open connections see the new content. */
export async function replaceDatabase(
  sourcePath: string,
  livePath: string,
): Promise<void> {
  const source = new Database(sourcePath, {
    readonly: true,
    fileMustExist: true,
  });
  try {
    await source.backup(livePath);
  } finally {
    source.close();
  }
}
