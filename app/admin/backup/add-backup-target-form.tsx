"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAppMutation } from "@/lib/actions/use-app-mutation";
import { addBackupTarget as addBackupTargetAction } from "./actions";

export function AddBackupTargetForm({
  backupRoot,
  remotes,
}: {
  backupRoot: string;
  remotes: string[] | null;
}) {
  const t = useTranslations("admin.backup");
  const router = useRouter();
  const { execute: addBackupTarget } = useAppMutation(addBackupTargetAction);
  const [pending, startTransition] = useTransition();
  const [kind, setKind] = useState("directory");
  const [error, setError] = useState<string | null>(null);

  const rcloneHelp =
    remotes === null
      ? t("rcloneUnavailableHint")
      : remotes.length === 0
        ? t("rcloneNoRemotes")
        : t("rcloneRemotes", { remotes: remotes.join(", ") });

  return (
    <form
      className="rounded-md border p-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (pending) return;
        const form = event.currentTarget;
        const data = new FormData(form);
        setError(null);
        startTransition(async () => {
          try {
            await addBackupTarget(data);
            toast.success(t("targetAdded"));
            form.reset();
            router.refresh();
          } catch (failure) {
            setError(failure instanceof Error ? failure.message : t("removeError"));
          }
        });
      }}
    >
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="backup-kind">{t("kind")}</FieldLabel>
          <Select name="kind" value={kind} onValueChange={setKind} disabled={pending}>
            <SelectTrigger id="backup-kind" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="directory">{t("kinds.directory")}</SelectItem>
                <SelectItem value="rclone" disabled={!remotes?.length}>
                  {t("kinds.rclone")}
                </SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
          {kind === "directory" && <FieldDescription>{rcloneHelp}</FieldDescription>}
        </Field>
        <Field>
          <FieldLabel htmlFor="backup-location">{t("location")}</FieldLabel>
          <Input
            id="backup-location"
            name="location"
            maxLength={300}
            placeholder={kind === "rclone" ? `${remotes?.[0] ?? "dropbox"}:Wardly` : "nas/wardly"}
            required={kind === "rclone"}
            disabled={pending}
            autoComplete="off"
          />
          <FieldDescription className="break-all">
            {kind === "rclone"
              ? `${t("rcloneHint")} ${rcloneHelp}`
              : t("folderHint", { root: backupRoot })}
          </FieldDescription>
        </Field>
        {error && <FieldError>{error}</FieldError>}
        <div>
          <Button type="submit" disabled={pending}>
            {pending ? t("adding") : t("addTarget")}
          </Button>
        </div>
      </FieldGroup>
    </form>
  );
}
