"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

/** Typing the ward name guards against restoring by accident. */
export function RestoreConfirmDialog({
  file,
  wardName,
  onCancel,
  onConfirm,
}: {
  file: string;
  wardName: string;
  onCancel: () => void;
  onConfirm: (confirmation: string) => Promise<unknown>;
}) {
  const t = useTranslations("admin.backup");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <Dialog open onOpenChange={(open) => !open && !pending && onCancel()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("confirmTitle")}</DialogTitle>
          <DialogDescription className="break-all">
            {t("confirmDescription", { file, ward: wardName })}
          </DialogDescription>
        </DialogHeader>
        <form
          id="restore-confirm"
          onSubmit={(event) => {
            event.preventDefault();
            setError(null);
            startTransition(async () => {
              try {
                await onConfirm(confirmation);
                toast.success(t("restored"));
                // Users and sessions may differ in the restored data.
                window.location.reload();
              } catch (failure) {
                setError(failure instanceof Error ? failure.message : t("restoreError"));
              }
            });
          }}
        >
          <Field>
            <FieldLabel htmlFor="restore-confirmation">{t("confirmLabel")}</FieldLabel>
            <Input
              id="restore-confirmation"
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
              autoComplete="off"
              disabled={pending}
            />
            {error && <FieldError>{error}</FieldError>}
          </Field>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={onCancel} disabled={pending}>
            {t("cancel")}
          </Button>
          <Button
            type="submit"
            form="restore-confirm"
            variant="destructive"
            disabled={pending || confirmation.trim() !== wardName}
          >
            {pending ? t("restoring") : t("confirmAction")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
