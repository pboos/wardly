import assert from "node:assert/strict";
import test from "node:test";
import { gzipSync } from "node:zlib";
import { packBackup, unpackBackup } from "./archive.ts";
import { BackupError } from "./errors.ts";
import {
  backupFileName,
  backupsToPrune,
  parseBackupFileName,
} from "./file-name.ts";
import {
  ON_CHANGE_MIN_INTERVAL_MS,
  isOnChangeDue,
  scheduledSlot,
} from "./schedule.ts";
import { normalizeTargetLocation } from "./target-location.ts";

const SQLITE = Buffer.concat([
  Buffer.from("SQLite format 3\0", "latin1"),
  Buffer.alloc(200, 7),
]);

function code(error) {
  return error instanceof BackupError ? error.code : String(error);
}

test("backup file names round-trip and retention only prunes the oldest backups", () => {
  const name = backupFileName(new Date("2026-03-04T05:06:07Z"), true);
  assert.equal(name, "wardly-20260304-050607Z.db.gz.enc");
  assert.deepEqual(parseBackupFileName(name), {
    createdAt: new Date("2026-03-04T05:06:07Z"),
    encrypted: true,
  });
  assert.equal(parseBackupFileName("../wardly-20260304-050607Z.db.gz"), null);

  const names = [
    "wardly-20260101-000000Z.db.gz",
    "notes.txt",
    "wardly-20260103-000000Z.db.gz.enc",
    "wardly-20260102-000000Z.db.gz",
  ];
  assert.deepEqual(backupsToPrune(names, 2), ["wardly-20260101-000000Z.db.gz"]);
  assert.deepEqual(backupsToPrune(names, 0).length, 2, "always keeps the newest");
});

test("archives round-trip plain and encrypted, and reject wrong keys and foreign files", () => {
  assert.deepEqual(unpackBackup(packBackup(SQLITE, null), null), SQLITE);
  assert.deepEqual(unpackBackup(SQLITE, null), SQLITE, "accepts a raw database");

  const encrypted = packBackup(SQLITE, "correct horse battery");
  assert.ok(!encrypted.includes(gzipSync(SQLITE).subarray(10, 40)));
  assert.deepEqual(unpackBackup(encrypted, "correct horse battery"), SQLITE);
  assert.throws(() => unpackBackup(encrypted, null), (e) => code(e) === "encryptedNoKey");
  assert.throws(
    () => unpackBackup(encrypted, "wrong horse battery!"),
    (e) => code(e) === "decryptFailed",
  );
  const tampered = Buffer.from(encrypted);
  tampered[tampered.length - 1] ^= 1;
  assert.throws(
    () => unpackBackup(tampered, "correct horse battery"),
    (e) => code(e) === "decryptFailed",
  );
  assert.throws(() => unpackBackup(Buffer.from("hello"), null), (e) => code(e) === "notBackup");
  assert.throws(
    () => unpackBackup(gzipSync(Buffer.from("not sqlite")), null),
    (e) => code(e) === "notBackup",
  );
});

test("target locations stay relative to the backup folder or name a configured rclone remote", () => {
  assert.deepEqual(normalizeTargetLocation("directory", " nas\\wardly/ "), {
    location: "nas/wardly",
  });
  assert.deepEqual(normalizeTargetLocation("directory", ""), { location: "" });
  for (const unsafe of ["../etc", "a/../../b", "/etc", "C:\\data", "a/./b", "a\u0000b"]) {
    assert.equal(normalizeTargetLocation("directory", unsafe), null, unsafe);
  }
  assert.deepEqual(normalizeTargetLocation("rclone", "dropbox:Wardly/backups"), {
    remote: "dropbox",
    location: "dropbox:Wardly/backups",
  });
  assert.deepEqual(normalizeTargetLocation("rclone", "gdrive:"), {
    remote: "gdrive",
    location: "gdrive:",
  });
  for (const unsafe of [":local:/etc", "--config=/x:y", "nas", "nas:../x", "nas:/abs"]) {
    assert.equal(normalizeTargetLocation("rclone", unsafe), null, unsafe);
  }
  assert.equal(normalizeTargetLocation("directory", "x".repeat(301)), null);
});

test("scheduled slots follow the ward time zone for hourly, daily, and weekly backups", () => {
  const zurich = "Europe/Zurich";
  // 2026-07-01 is a Wednesday; 00:30 UTC is 02:30 in Zurich (CEST).
  const now = new Date("2026-07-01T00:30:00Z");
  const daily = { schedule: "daily", time: "02:00", weekday: 0 };
  assert.equal(scheduledSlot(daily, now, zurich), "d:2026-07-01");
  assert.equal(scheduledSlot({ ...daily, time: "03:00" }, now, zurich), "d:2026-06-30");
  assert.equal(scheduledSlot(daily, now, "America/New_York"), "d:2026-06-30");
  assert.equal(scheduledSlot({ ...daily, schedule: "hourly" }, now, zurich), "h:2026-07-01T02");

  const weekly = { schedule: "weekly", time: "02:00", weekday: 3 };
  assert.equal(scheduledSlot(weekly, now, zurich), "w:2026-07-01");
  assert.equal(scheduledSlot({ ...weekly, time: "04:00" }, now, zurich), "w:2026-06-24");
  assert.equal(scheduledSlot({ ...weekly, weekday: 0 }, now, zurich), "w:2026-06-28");
  assert.equal(scheduledSlot({ ...daily, schedule: "off" }, now, zurich), null);
});

test("change-triggered backups wait for a change and the minimum interval", () => {
  const now = new Date("2026-07-01T12:00:00Z");
  const recent = new Date(now.getTime() - ON_CHANGE_MIN_INTERVAL_MS + 1000).toISOString();
  const old = new Date(now.getTime() - ON_CHANGE_MIN_INTERVAL_MS).toISOString();
  assert.equal(isOnChangeDue({}, "a", now), true);
  assert.equal(isOnChangeDue({ lastSignature: "a", lastSuccessAt: old }, "a", now), false);
  assert.equal(isOnChangeDue({ lastSignature: "a", lastSuccessAt: recent }, "b", now), false);
  assert.equal(isOnChangeDue({ lastSignature: "a", lastSuccessAt: old }, "b", now), true);
});
