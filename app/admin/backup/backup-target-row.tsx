"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useAppMutation } from "@/lib/actions/use-app-mutation";
import {
  removeBackupTarget as removeBackupTargetAction,
  setBackupTargetEnabled as setBackupTargetEnabledAction,
} from "./actions";
import { TargetBackupsDialog } from "./target-backups-dialog";

export type BackupTargetView = {
  id: string;
  kind: string;
  location: string;
  enabled: boolean;
};

export function BackupTargetRow({
  target,
  wardName,
}: {
  target: BackupTargetView;
  wardName: string;
}) {
  const t = useTranslations("admin.backup");
  const router = useRouter();
  const { execute: setEnabled } = useAppMutation(setBackupTargetEnabledAction);
  const { execute: remove } = useAppMutation(removeBackupTargetAction);
  const [pending, startTransition] = useTransition();
  const [showBackups, setShowBackups] = useState(false);
  const label =
    target.kind === "directory" && target.location === ""
      ? t("rootFolder")
      : target.location;

  function mutate(operation: () => Promise<unknown>, success?: string) {
    startTransition(async () => {
      try {
        await operation();
        if (success) toast.success(success);
        router.refresh();
      } catch (error) {
        toast.error(error instanceof Error ? error.message : t("removeError"));
      }
    });
  }

  return (
    <li className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="font-mono text-sm break-all">{label}</span>
        <Badge variant="outline" className="h-auto w-fit whitespace-normal text-left">
          {t(target.kind === "rclone" ? "kinds.rclone" : "kinds.directory")}
        </Badge>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-sm">
          <Switch
            checked={target.enabled}
            disabled={pending}
            onCheckedChange={(enabled) => mutate(() => setEnabled(target.id, enabled))}
          />
          {t("enabled")}
        </label>
        <Button variant="outline" size="sm" onClick={() => setShowBackups(true)}>
          {t("showBackups")}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          disabled={pending}
          onClick={() => mutate(() => remove(target.id), t("removed"))}
        >
          {t("remove")}
        </Button>
      </div>
      {showBackups && (
        <TargetBackupsDialog
          targetId={target.id}
          location={label}
          wardName={wardName}
          onClose={() => setShowBackups(false)}
        />
      )}
    </li>
  );
}
