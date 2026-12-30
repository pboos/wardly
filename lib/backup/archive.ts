import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
  scryptSync,
} from "node:crypto";
import { gunzipSync, gzipSync } from "node:zlib";
import { MAX_BACKUP_BYTES } from "./config";
import { BackupError } from "./errors";

// Encrypted layout: MAGIC | salt(16) | iv(12) | tag(16) | AES-256-GCM(gzip(sqlite)).
const MAGIC = Buffer.from("WARDLYBK1\0", "latin1");
const SALT_BYTES = 16;
const IV_BYTES = 12;
const TAG_BYTES = 16;
const HEADER_BYTES = MAGIC.length + SALT_BYTES + IV_BYTES + TAG_BYTES;
const SQLITE_HEADER = Buffer.from("SQLite format 3\0", "latin1");

function deriveKey(passphrase: string, salt: Buffer): Buffer {
  return scryptSync(passphrase, salt, 32, {
    N: 2 ** 15,
    r: 8,
    p: 1,
    maxmem: 64 * 1024 * 1024,
  });
}

export function isEncryptedBackup(data: Buffer): boolean {
  return (
    data.length >= HEADER_BYTES && data.subarray(0, MAGIC.length).equals(MAGIC)
  );
}

export function isSqliteDatabase(data: Buffer): boolean {
  return data.subarray(0, SQLITE_HEADER.length).equals(SQLITE_HEADER);
}

/** gzip the SQLite snapshot and, when a key is configured, encrypt it. */
export function packBackup(sqlite: Buffer, key: string | null): Buffer {
  const compressed = gzipSync(sqlite, { level: 9 });
  if (!key) return compressed;
  const salt = randomBytes(SALT_BYTES);
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", deriveKey(key, salt), iv);
  const body = Buffer.concat([cipher.update(compressed), cipher.final()]);
  return Buffer.concat([MAGIC, salt, iv, cipher.getAuthTag(), body]);
}

/** Reverse of `packBackup`; also accepts a plain uncompressed SQLite file. */
export function unpackBackup(data: Buffer, key: string | null): Buffer {
  if (data.length > MAX_BACKUP_BYTES) throw new BackupError("tooLarge");
  let compressed = data;
  if (isEncryptedBackup(data)) {
    if (!key) throw new BackupError("encryptedNoKey");
    let offset = MAGIC.length;
    const salt = data.subarray(offset, (offset += SALT_BYTES));
    const iv = data.subarray(offset, (offset += IV_BYTES));
    const tag = data.subarray(offset, (offset += TAG_BYTES));
    try {
      const decipher = createDecipheriv(
        "aes-256-gcm",
        deriveKey(key, salt),
        iv,
      );
      decipher.setAuthTag(tag);
      compressed = Buffer.concat([
        decipher.update(data.subarray(offset)),
        decipher.final(),
      ]);
    } catch {
      throw new BackupError("decryptFailed");
    }
  }
  if (isSqliteDatabase(compressed)) return compressed;
  let sqlite: Buffer;
  try {
    sqlite = gunzipSync(compressed, { maxOutputLength: MAX_BACKUP_BYTES });
  } catch (error) {
    if (error instanceof RangeError) throw new BackupError("tooLarge");
    throw new BackupError("notBackup");
  }
  if (!isSqliteDatabase(sqlite)) throw new BackupError("notBackup");
  return sqlite;
}
