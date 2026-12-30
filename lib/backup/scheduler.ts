import "server-only";
import { prisma } from "@/lib/prisma";
import { databaseFilePath } from "./config";
import { databaseSignature } from "./database";
import { BackupError } from "./errors";
import {
  RETRY_AFTER_FAILURE_MS,
  isOnChangeDue,
  scheduledSlot,
} from "./schedule";
import { runBackup } from "./service";
import { readBackupState, updateBackupState } from "./state";

const schedulerGlobal = globalThis as typeof globalThis & {
  backupSchedulerStarted?: boolean;
};

/** One scheduler pass; exported for tests. */
export async function runScheduledBackupPass(now = new Date()): Promise<void> {
  const ward = await prisma.ward.findFirst({
    select: { id: true, time_zone: true, backup_setting: true },
  });
  const setting = ward?.backup_setting;
  if (!ward || !setting || setting.schedule === "off") return;
  const targets = await prisma.backup_target.count({
    where: { ward_id: ward.id, enabled: true },
  });
  if (targets === 0) return;

  const state = readBackupState();
  if (state.retryAfter && now < new Date(state.retryAfter)) return;

  let slot: string | null = null;
  if (setting.schedule === "on_change") {
    if (!isOnChangeDue(state, databaseSignature(databaseFilePath()), now)) {
      return;
    }
  } else {
    slot = scheduledSlot(setting, now, ward.time_zone);
    if (!slot || slot === state.lastSlot) return;
  }
  // Retrying a slot only re-uploads to the targets that failed, so a broken target
  // cannot flood healthy ones and push their older backups out of retention.
  const retryTargets =
    slot && state.pendingSlot === slot ? state.pendingTargets : undefined;

  let done: boolean;
  let failedTargets: string[] | undefined = retryTargets;
  try {
    const run = await runBackup(
      ward.id,
      slot ? "scheduled" : "change",
      { skipIfUnchanged: !slot, targetIds: retryTargets },
    );
    if (run === null || run.ok) {
      done = true;
    } else if (run.targets.some((target) => target.ok)) {
      // On-change backups wait for the next change; slots retry the failed targets.
      done = !slot;
      failedTargets = run.targets
        .filter((target) => !target.ok && target.id)
        .map((target) => target.id as string);
    } else {
      done = false;
    }
  } catch (error) {
    if (error instanceof BackupError && error.code === "busy") return;
    // Every target still pending for this slot was removed or disabled.
    done = Boolean(
      retryTargets && error instanceof BackupError && error.code === "noTargets",
    );
  }
  updateBackupState((current) => ({
    ...current,
    lastSlot: done && slot ? slot : current.lastSlot,
    pendingSlot: done || !slot || !failedTargets ? undefined : slot,
    pendingTargets: done || !slot ? undefined : failedTargets,
    retryAfter: done
      ? undefined
      : new Date(now.getTime() + RETRY_AFTER_FAILURE_MS).toISOString(),
  }));
}

export function startBackupScheduler() {
  if (schedulerGlobal.backupSchedulerStarted) return;
  schedulerGlobal.backupSchedulerStarted = true;

  async function tick() {
    try {
      await runScheduledBackupPass();
    } catch (error) {
      if (!(error instanceof BackupError && error.code === "busy")) {
        console.error(
          "Backup scheduler pass failed; see Admin → Backup for details.",
        );
      }
    } finally {
      setTimeout(tick, 60_000).unref();
    }
  }
  setTimeout(tick, 5_000).unref();
}
