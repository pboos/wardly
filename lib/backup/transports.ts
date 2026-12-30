import { execFile } from "node:child_process";
import {
  copyFileSync,
  mkdirSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
} from "node:fs";
import { join, relative, resolve, isAbsolute } from "node:path";
import { promisify } from "node:util";
import { backupRoot, rcloneBinary } from "./config";
import { BackupError } from "./errors";
import { parseBackupFileName } from "./file-name";
import {
  normalizeTargetLocation,
  type BackupTargetKind,
} from "./target-location";

const run = promisify(execFile);
const RCLONE_TIMEOUT_MS = 10 * 60 * 1000;

export type BackupFile = { name: string; size: number; modifiedAt: string };

export interface BackupTransport {
  upload(localFile: string, name: string): Promise<void>;
  list(): Promise<BackupFile[]>;
  download(name: string, localFile: string): Promise<void>;
  remove(name: string): Promise<void>;
}

function assertBackupName(name: string) {
  if (!parseBackupFileName(name)) throw new BackupError("fileNotFound");
}

/** Folder below BACKUP_DIR; rejects anything that resolves outside of it. */
export function backupDirectory(location: string): string {
  const root = backupRoot();
  const directory = resolve(root, location);
  const fromRoot = relative(root, directory);
  if (fromRoot.startsWith("..") || isAbsolute(fromRoot)) {
    throw new BackupError("invalidLocation");
  }
  return directory;
}

export function folderTransport(directory: string): BackupTransport {
  return {
    async upload(localFile, name) {
      mkdirSync(directory, { recursive: true });
      // Copy then rename, so readers never see a partially written backup.
      const partial = join(directory, `.${name}.partial`);
      copyFileSync(localFile, partial);
      renameSync(partial, join(directory, name));
    },
    async list() {
      let names: string[];
      try {
        names = readdirSync(directory);
      } catch {
        return [];
      }
      return names
        .filter((name) => parseBackupFileName(name))
        .map((name) => {
          const stat = statSync(join(directory, name));
          return {
            name,
            size: stat.size,
            modifiedAt: stat.mtime.toISOString(),
          };
        });
    },
    async download(name, localFile) {
      assertBackupName(name);
      try {
        copyFileSync(join(directory, name), localFile);
      } catch {
        throw new BackupError("fileNotFound");
      }
    },
    async remove(name) {
      assertBackupName(name);
      rmSync(join(directory, name), { force: true });
    },
  };
}

async function rclone(args: string[]): Promise<string> {
  try {
    const { stdout } = await run(rcloneBinary(), args, {
      timeout: RCLONE_TIMEOUT_MS,
      maxBuffer: 16 * 1024 * 1024,
      windowsHide: true,
    });
    return stdout;
  } catch (error) {
    const failure = error as NodeJS.ErrnoException & { stderr?: string };
    if (failure.code === "ENOENT") throw new BackupError("rcloneUnavailable");
    const detail = (failure.stderr || failure.message || "")
      .split("\n")
      .filter(Boolean)
      .at(-1);
    throw new BackupError("targetFailed", detail);
  }
}

/** Remote names from the operator's rclone config; empty when rclone is missing. */
export async function listRcloneRemotes(): Promise<string[] | null> {
  try {
    const output = await rclone(["listremotes"]);
    return output
      .split("\n")
      .map((line) => line.trim().replace(/:$/, ""))
      .filter(Boolean);
  } catch {
    return null;
  }
}

function rcloneTransport(location: string): BackupTransport {
  const parsed = normalizeTargetLocation("rclone", location);
  if (!parsed) throw new BackupError("invalidLocation");
  const base = parsed.location.endsWith(":")
    ? parsed.location
    : `${parsed.location}/`;
  return {
    async upload(localFile, name) {
      await rclone(["copyto", "--", localFile, `${base}${name}`]);
    },
    async list() {
      let output: string;
      try {
        output = await rclone([
          "lsjson",
          "--files-only",
          "--no-mimetype",
          "--",
          parsed.location,
        ]);
      } catch (error) {
        // A destination that has never received a backup does not exist yet.
        if (
          error instanceof BackupError &&
          /not found/i.test(error.message)
        )
          return [];
        throw error;
      }
      const entries = JSON.parse(output) as {
        Name: string;
        Size: number;
        ModTime: string;
      }[];
      return entries
        .filter((entry) => parseBackupFileName(entry.Name))
        .map((entry) => ({
          name: entry.Name,
          size: entry.Size,
          modifiedAt: entry.ModTime,
        }));
    },
    async download(name, localFile) {
      assertBackupName(name);
      await rclone(["copyto", "--", `${base}${name}`, localFile]);
    },
    async remove(name) {
      assertBackupName(name);
      await rclone(["deletefile", "--", `${base}${name}`]);
    },
  };
}

export function transportFor(target: {
  kind: string;
  location: string;
}): BackupTransport {
  switch (target.kind as BackupTargetKind) {
    case "directory": {
      const parsed = normalizeTargetLocation("directory", target.location);
      if (!parsed) throw new BackupError("invalidLocation");
      return folderTransport(backupDirectory(parsed.location));
    }
    case "rclone":
      return rcloneTransport(target.location);
    default:
      throw new BackupError("invalidLocation");
  }
}
