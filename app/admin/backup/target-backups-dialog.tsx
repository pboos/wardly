"use client";

import { useEffect, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAppMutation } from "@/lib/actions/use-app-mutation";
import type { BackupFile } from "@/lib/backup/transports";
import {
  listBackupsAtTarget as listBackupsAtTargetAction,
  restoreBackupFromTarget as restoreBackupFromTargetAction,
} from "./actions";
import { RestoreConfirmDialog } from "./restore-confirm-dialog";

export function TargetBackupsDialog({
  targetId,
  location,
  wardName,
  onClose,
}: {
  targetId: string;
  location: string;
  wardName: string;
  onClose: () => void;
}) {
  const t = useTranslations("admin.backup");
  const format = useFormatter();
  const { execute: listBackups } = useAppMutation(listBackupsAtTargetAction);
  const { execute: restore } = useAppMutation(restoreBackupFromTargetAction);
  const [files, setFiles] = useState<BackupFile[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    listBackups(targetId).then(
      (result) => active && setFiles(result),
      (failure) =>
        active && setError(failure instanceof Error ? failure.message : t("restoreError")),
    );
    return () => {
      active = false;
    };
  }, [listBackups, targetId, t]);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{t("availableBackups", { location })}</DialogTitle>
          <DialogDescription>{t("restoreDescription")}</DialogDescription>
        </DialogHeader>
        {error ? (
          <p className="text-sm text-destructive">{error}</p>
        ) : files === null ? (
          <p className="text-sm text-muted-foreground">{t("loading")}</p>
        ) : files.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("noBackups")}</p>
        ) : (
          <ul className="flex max-h-80 flex-col divide-y overflow-y-auto rounded-md border">
            {files.map((file) => (
              <li
                key={file.name}
                className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center"
              >
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="font-mono text-xs break-all">{file.name}</span>
                  <span className="text-xs text-muted-foreground">
                    {format.dateTime(new Date(file.modifiedAt), {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                    {" · "}
                    {format.number(file.size / 1024, { maximumFractionDigits: 0 })} KB
                  </span>
                </div>
                <Button variant="outline" size="sm" onClick={() => setSelected(file.name)}>
                  {t("restore")}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
      {selected && (
        <RestoreConfirmDialog
          file={selected}
          wardName={wardName}
          onCancel={() => setSelected(null)}
          onConfirm={(confirmation) => restore(targetId, selected, confirmation)}
        />
      )}
    </Dialog>
  );
}
