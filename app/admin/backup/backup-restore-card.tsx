"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { RESTORE_CONFIRM_HEADER } from "@/lib/backup/constants";
import { RestoreConfirmDialog } from "./restore-confirm-dialog";

async function uploadRestore(file: File, confirmation: string, fallback: string) {
  const response = await fetch("/api/backup/restore", {
    method: "POST",
    headers: {
      "Content-Type": "application/octet-stream",
      [RESTORE_CONFIRM_HEADER]: encodeURIComponent(confirmation),
    },
    body: file,
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.error ?? fallback);
  }
}

export function BackupRestoreCard({ wardName }: { wardName: string }) {
  const t = useTranslations("admin.backup");
  const [file, setFile] = useState<File | null>(null);
  const [confirming, setConfirming] = useState(false);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("restoreTitle")}</CardTitle>
        <CardDescription>{t("restoreDescription")}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-end">
        <Field className="flex-1">
          <FieldLabel htmlFor="restore-file">{t("uploadLabel")}</FieldLabel>
          <Input
            id="restore-file"
            type="file"
            accept=".gz,.enc,.db"
            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
          />
        </Field>
        <Button
          variant="destructive"
          disabled={!file}
          onClick={() => setConfirming(true)}
        >
          {t("restoreUpload")}
        </Button>
      </CardContent>
      {confirming && file && (
        <RestoreConfirmDialog
          file={file.name}
          wardName={wardName}
          onCancel={() => setConfirming(false)}
          onConfirm={(confirmation) =>
            uploadRestore(file, confirmation, t("restoreError"))
          }
        />
      )}
    </Card>
  );
}
