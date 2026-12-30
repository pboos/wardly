import { migrateTestDatabase } from "../actions/migrate-test-db.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";

const directory = mkdtempSync(join(tmpdir(), "wardly-backup-test-"));
const livePath = join(directory, "live.db");
process.env.DATABASE_URL = `file:${livePath}`;
process.env.BACKUP_DIR = join(directory, "backups");
process.env.BACKUP_ENCRYPTION_KEY = "test-encryption-key-123";

const migrationNames = readdirSync(new URL("../../prisma/migrations/", import.meta.url))
  .filter((name) => /^\d/.test(name))
  .sort();

function recordMigrations(db, names) {
  db.exec(`CREATE TABLE IF NOT EXISTS "_prisma_migrations" (
    "id" TEXT PRIMARY KEY NOT NULL, "checksum" TEXT NOT NULL, "finished_at" DATETIME,
    "migration_name" TEXT NOT NULL, "logs" TEXT, "rolled_back_at" DATETIME,
    "started_at" DATETIME NOT NULL DEFAULT current_timestamp, "applied_steps_count" INTEGER NOT NULL DEFAULT 0)`);
  const insert = db.prepare(
    "INSERT INTO _prisma_migrations (id, checksum, finished_at, migration_name) VALUES (?, 'x', current_timestamp, ?)",
  );
  for (const name of names) insert.run(name, name);
}

const live = new Database(livePath);
migrateTestDatabase(live);
recordMigrations(live, migrationNames);
live.close();

const { prisma } = await import("../prisma.ts");
const { runBackup } = await import("./service.ts");
const { restoreBackup } = await import("./restore.ts");
const { runScheduledBackupPass } = await import("./scheduler.ts");
const { readBackupState } = await import("./state.ts");
const { unpackBackup, packBackup } = await import("./archive.ts");
const { transportFor } = await import("./transports.ts");
const { BackupError } = await import("./errors.ts");

const backupFolder = join(directory, "backups", "nas");
const backupFiles = () => readdirSync(backupFolder).filter((name) => name.endsWith(".enc"));
const rejects = (promise, code) =>
  assert.rejects(promise, (error) => error instanceof BackupError && error.code === code);

/** Raw SQLite copy of the newest backup, edited before being offered for restore. */
function editedBackup(edit) {
  const file = join(directory, "candidate.db");
  const [newest] = backupFiles().sort().reverse();
  writeFileSync(
    file,
    unpackBackup(readFileSync(join(backupFolder, newest)), process.env.BACKUP_ENCRYPTION_KEY),
  );
  const db = new Database(file);
  edit(db);
  db.close();
  return readFileSync(file);
}

test.after(async () => {
  await prisma.$disconnect();
  rmSync(directory, { recursive: true, force: true });
});

test("backs up to a folder target and restores the snapshot over the live database", async () => {
  await prisma.ward.create({ data: { id: "w1", name: "Ward One", time_zone: "Europe/Zurich" } });
  await rejects(runBackup("w1", "manual"), "noTargets");
  await prisma.backup_target.create({ data: { ward_id: "w1", kind: "directory", location: "nas" } });

  const run = await runBackup("w1", "manual");
  assert.equal(run.ok, true);
  assert.deepEqual(backupFiles(), [run.fileName]);
  assert.equal(await runBackup("w1", "change", { skipIfUnchanged: true }), null);

  await prisma.ward.update({ where: { id: "w1" }, data: { name: "Changed" } });
  const backup = readFileSync(join(backupFolder, run.fileName));
  await restoreBackup(backup, run.fileName);

  const ward = await prisma.ward.findUniqueOrThrow({ where: { id: "w1" } });
  assert.equal(ward.name, "Ward One", "open connections see the restored data");
  assert.equal(readdirSync(join(directory, "backups-pre-restore")).length, 1);
  const [latest] = readBackupState().runs;
  assert.equal(latest.reason, "restore");
  assert.equal(latest.ok, true);
});

test("rejects backups that are foreign, newer, structurally different, or hold several wards", async () => {
  await rejects(restoreBackup(Buffer.from("nope"), "x"), "notBackup");
  await rejects(
    restoreBackup(editedBackup((db) => recordMigrations(db, ["99999999999999_future"])), "x"),
    "newerVersion",
  );
  await rejects(
    restoreBackup(
      editedBackup((db) =>
        db.exec("CREATE TRIGGER evil AFTER INSERT ON ward BEGIN DELETE FROM ward; END"),
      ),
      "x",
    ),
    "schemaMismatch",
  );
  await rejects(
    restoreBackup(
      editedBackup((db) =>
        db.prepare("INSERT INTO ward (id, name, time_zone, updated_at) VALUES ('w2', 'Two', 'UTC', 0)").run(),
      ),
      "x",
    ),
    "noWard",
  );
  await rejects(restoreBackup(packBackup(Buffer.from("x"), null), "x"), "notBackup");
  assert.equal(
    (await prisma.ward.findUniqueOrThrow({ where: { id: "w1" } })).name,
    "Ward One",
    "failed restores leave the live data untouched",
  );
  assert.equal(readBackupState().runs[0].ok, false);
});

test("folder targets cannot escape the backup folder", () => {
  for (const location of ["../outside", "/etc"]) {
    assert.throws(
      () => transportFor({ kind: "directory", location }),
      (error) => error instanceof BackupError && error.code === "invalidLocation",
    );
  }
  assert.throws(() => transportFor({ kind: "rclone", location: ":local:/etc" }));
});

test("the scheduler runs each daily slot once", async () => {
  await prisma.backup_setting.create({
    data: { ward_id: "w1", schedule: "daily", time: "02:00", retention: 1 },
  });
  const before = readBackupState().runs.length;
  await runScheduledBackupPass(new Date("2030-01-02T03:00:00Z"));
  assert.equal(readBackupState().runs.length, before + 1);
  assert.equal(readBackupState().runs[0].reason, "scheduled");
  assert.equal(readBackupState().lastSlot, "d:2030-01-02");
  await runScheduledBackupPass(new Date("2030-01-02T04:00:00Z"));
  assert.equal(readBackupState().runs.length, before + 1, "same slot is not repeated");
  assert.equal(backupFiles().length, 1, "retention keeps one backup");
  assert.ok(existsSync(join(directory, "backup-state.json")));
});

test("slot retries only upload to the targets that failed", async () => {
  await prisma.backup_setting.update({ where: { ward_id: "w1" }, data: { retention: 10 } });
  writeFileSync(join(directory, "backups", "blocked"), "not a folder");
  const broken = await prisma.backup_target.create({
    data: { ward_id: "w1", kind: "directory", location: "blocked" },
  });
  const healthy = backupFiles().length;
  // Backup names have one-second resolution; distinct names make extra uploads countable.
  const nextSecond = () => new Promise((resolve) => setTimeout(resolve, 1100));

  await nextSecond();

  await runScheduledBackupPass(new Date("2030-01-03T03:00:00Z"));
  assert.equal(backupFiles().length, healthy + 1);
  assert.deepEqual(readBackupState().pendingTargets, [broken.id]);
  assert.equal(readBackupState().lastSlot, "d:2030-01-02");

  await nextSecond();
  await runScheduledBackupPass(new Date("2030-01-03T03:20:00Z"));
  assert.equal(backupFiles().length, healthy + 1, "healthy target is not uploaded again");
  assert.deepEqual(readBackupState().runs[0].targets.map((t) => t.id), [broken.id]);

  rmSync(join(directory, "backups", "blocked"));
  await nextSecond();
  await runScheduledBackupPass(new Date("2030-01-03T03:40:00Z"));
  assert.equal(readBackupState().lastSlot, "d:2030-01-03");
  assert.equal(readBackupState().pendingTargets, undefined);
  assert.equal(backupFiles().length, healthy + 1);
});
