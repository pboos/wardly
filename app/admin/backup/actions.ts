"use server";

import { mkdirSync } from "node:fs";
import { revalidatePath } from "next/cache";
import { ActionError } from "@/lib/actions/action-error";
import { authenticatedAction } from "@/lib/auth/action";
import type { SessionIdentity } from "@/lib/auth/action-result";
import { BackupError } from "@/lib/backup/errors";
import { restoreFromTarget } from "@/lib/backup/restore";
import { isBackupSchedule } from "@/lib/backup/schedule";
import { listTargetBackups, runBackup } from "@/lib/backup/service";
import {
  isBackupTargetKind,
  normalizeTargetLocation,
} from "@/lib/backup/target-location";
import { backupDirectory, listRcloneRemotes } from "@/lib/backup/transports";
import { getServerTranslator } from "@/lib/i18n/server-translator";
import { prisma } from "@/lib/prisma";
import { isMeetingTime } from "@/lib/tasks/reminder-schedule";

const MAX_RETENTION = 365;

async function translated<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    if (error instanceof BackupError) {
      const t = await getServerTranslator("admin.backup.errors");
      throw new ActionError(t(error.code));
    }
    throw error;
  }
}

function integerIn(value: FormDataEntryValue | null, min: number, max: number) {
  const number = Number(value);
  return Number.isInteger(number) && number >= min && number <= max
    ? number
    : null;
}

export async function saveBackupSettings(
  identity: SessionIdentity | null,
  formData: FormData,
) {
  return authenticatedAction(identity, async (user) => {
    const t = await getServerTranslator("admin.backup");
    const schedule = formData.get("schedule");
    const time = formData.get("time");
    const weekday = integerIn(formData.get("weekday"), 0, 6);
    const retention = integerIn(formData.get("retention"), 1, MAX_RETENTION);
    if (!isBackupSchedule(schedule)) throw new ActionError(t("invalidSchedule"));
    if (!isMeetingTime(time)) throw new ActionError(t("invalidTime"));
    if (weekday === null) throw new ActionError(t("invalidSchedule"));
    if (retention === null) throw new ActionError(t("invalidRetention"));

    const data = { schedule, time, weekday, retention, updated_at: new Date() };
    await prisma.backup_setting.upsert({
      where: { ward_id: user.ward_id },
      create: { ward_id: user.ward_id, ...data },
      update: data,
    });
    revalidatePath("/admin/backup");
  });
}

export async function addBackupTarget(
  identity: SessionIdentity | null,
  formData: FormData,
) {
  return authenticatedAction(identity, (user) =>
    translated(async () => {
      const kind = formData.get("kind");
      if (!isBackupTargetKind(kind)) throw new BackupError("invalidLocation");
      const parsed = normalizeTargetLocation(kind, formData.get("location"));
      if (!parsed) throw new BackupError("invalidLocation");

      if (kind === "directory") {
        try {
          mkdirSync(backupDirectory(parsed.location), { recursive: true });
        } catch (error) {
          if (error instanceof BackupError) throw error;
          throw new BackupError("targetFailed");
        }
      } else {
        const remotes = await listRcloneRemotes();
        if (remotes === null) throw new BackupError("rcloneUnavailable");
        if (!remotes.includes(parsed.remote ?? "")) {
          throw new BackupError("unknownRemote");
        }
      }

      await prisma.backup_target.upsert({
        where: {
          ward_id_kind_location: {
            ward_id: user.ward_id,
            kind,
            location: parsed.location,
          },
        },
        create: { ward_id: user.ward_id, kind, location: parsed.location },
        update: { enabled: true, updated_at: new Date() },
      });
      revalidatePath("/admin/backup");
    }),
  );
}

export async function setBackupTargetEnabled(
  identity: SessionIdentity | null,
  targetId: string,
  enabled: boolean,
) {
  return authenticatedAction(identity, async (user) => {
    await prisma.backup_target.updateMany({
      where: { id: targetId, ward_id: user.ward_id },
      data: { enabled: enabled === true, updated_at: new Date() },
    });
    revalidatePath("/admin/backup");
  });
}

export async function removeBackupTarget(
  identity: SessionIdentity | null,
  targetId: string,
) {
  return authenticatedAction(identity, async (user) => {
    await prisma.backup_target.deleteMany({
      where: { id: targetId, ward_id: user.ward_id },
    });
    revalidatePath("/admin/backup");
  });
}

export async function runBackupNow(identity: SessionIdentity | null) {
  return authenticatedAction(identity, (user) =>
    translated(async () => {
      const run = await runBackup(user.ward_id, "manual");
      revalidatePath("/admin/backup");
      return { ok: run?.ok ?? true, fileName: run?.fileName ?? null };
    }),
  );
}

export async function listBackupsAtTarget(
  identity: SessionIdentity | null,
  targetId: string,
) {
  return authenticatedAction(identity, (user) =>
    translated(() => listTargetBackups(user.ward_id, targetId)),
  );
}

export async function restoreBackupFromTarget(
  identity: SessionIdentity | null,
  targetId: string,
  fileName: string,
  confirmation: string,
) {
  return authenticatedAction(identity, async (user) => {
    const t = await getServerTranslator("admin.backup");
    const ward = await prisma.ward.findUniqueOrThrow({
      where: { id: user.ward_id },
      select: { name: true },
    });
    if (typeof confirmation !== "string" || confirmation.trim() !== ward.name) {
      throw new ActionError(t("confirmationMismatch"));
    }
    await translated(() =>
      restoreFromTarget(user.ward_id, targetId, String(fileName)),
    );
    revalidatePath("/", "layout");
  });
}
