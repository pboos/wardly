"use client";

import { useTranslations } from "next-intl";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { AddBackupTargetForm } from "./add-backup-target-form";
import { BackupTargetRow, type BackupTargetView } from "./backup-target-row";

export function BackupTargetsCard({
  targets,
  backupRoot,
  remotes,
  wardName,
}: {
  targets: BackupTargetView[];
  backupRoot: string;
  remotes: string[] | null;
  wardName: string;
}) {
  const t = useTranslations("admin.backup");
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("targetsTitle")}</CardTitle>
        <CardDescription>{t("targetsDescription")}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        {targets.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("noTargets")}</p>
        ) : (
          <ul className="flex flex-col divide-y rounded-md border">
            {targets.map((target) => (
              <BackupTargetRow key={target.id} target={target} wardName={wardName} />
            ))}
          </ul>
        )}
        <AddBackupTargetForm backupRoot={backupRoot} remotes={remotes} />
      </CardContent>
    </Card>
  );
}
