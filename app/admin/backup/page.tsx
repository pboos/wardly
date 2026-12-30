import { getTranslations } from "next-intl/server";
import { getCurrentUser } from "@/lib/auth/dal";
import { backupEncryptionKey, backupRoot } from "@/lib/backup/config";
import { readBackupState } from "@/lib/backup/state";
import { listRcloneRemotes } from "@/lib/backup/transports";
import { prisma } from "@/lib/prisma";
import { BackupRestoreCard } from "./backup-restore-card";
import { BackupScheduleForm } from "./backup-schedule-form";
import { BackupStatusCard } from "./backup-status-card";
import { BackupTargetsCard } from "./backup-targets-card";

function encryptionStatus(): "on" | "off" | "invalid" {
  try {
    return backupEncryptionKey() ? "on" : "off";
  } catch {
    return "invalid";
  }
}

export default async function BackupPage() {
  const user = await getCurrentUser();
  const t = await getTranslations("admin.backup");
  const [ward, targets, remotes] = await Promise.all([
    prisma.ward.findUniqueOrThrow({
      where: { id: user.ward_id },
      select: { name: true, backup_setting: true },
    }),
    prisma.backup_target.findMany({
      where: { ward_id: user.ward_id },
      orderBy: { created_at: "asc" },
      select: { id: true, kind: true, location: true, enabled: true },
    }),
    listRcloneRemotes(),
  ]);
  const setting = ward.backup_setting ?? {
    schedule: "off",
    time: "02:00",
    weekday: 0,
    retention: 14,
  };

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">{t("title")}</h1>
        <p className="text-sm text-muted-foreground">{t("description")}</p>
      </div>
      <BackupStatusCard
        runs={readBackupState().runs}
        encryption={encryptionStatus()}
        hasTargets={targets.some((target) => target.enabled)}
      />
      <BackupScheduleForm
        setting={{
          schedule: setting.schedule,
          time: setting.time,
          weekday: setting.weekday,
          retention: setting.retention,
        }}
      />
      <BackupTargetsCard
        targets={targets}
        backupRoot={backupRoot()}
        remotes={remotes}
        wardName={ward.name}
      />
      <BackupRestoreCard wardName={ward.name} />
    </div>
  );
}
