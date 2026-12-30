"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { IconSettings } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { updateSundayMeetingWardSettings as updateSundayMeetingWardSettingsAction } from "./actions";
import { useAppMutation } from "@/lib/actions/use-app-mutation";

/** Ward-level Sunday meeting settings: content locale and time zone. */
export function SundaySettingsDialog({
  contentLocale,
  timeZone,
}: {
  contentLocale: string;
  timeZone: string;
}) {
  const { execute: updateSundayMeetingWardSettings } = useAppMutation(
    updateSundayMeetingWardSettingsAction,
  );

  const router = useRouter();
  const t = useTranslations("sundayMeetings.settings");
  const tCommon = useTranslations("common");
  const [, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [locale, setLocale] = useState(contentLocale);
  const [zone, setZone] = useState(timeZone);

  function save() {
    startTransition(async () => {
      try {
        await updateSundayMeetingWardSettings({
          contentLocale: locale,
          timeZone: zone,
        });
        setOpen(false);
        router.refresh();
      } catch (error) {
        toast.error(
          error instanceof Error
            ? error.message
            : t("failed"),
        );
      }
    });
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
      >
        <IconSettings data-icon="inline-start" />
        {t("button")}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("title")}</DialogTitle>
          </DialogHeader>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="sunday-content-locale">
                {t("contentLocale")}
              </FieldLabel>
              <Input
                id="sunday-content-locale"
                value={locale}
                onChange={(event) => setLocale(event.target.value)}
                placeholder="en"
                aria-describedby="sunday-content-locale-description"
              />
              <FieldDescription id="sunday-content-locale-description">
                {t("contentLocaleDescription")}
              </FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="sunday-time-zone">{t("timeZone")}</FieldLabel>
              <Input
                id="sunday-time-zone"
                value={zone}
                onChange={(event) => setZone(event.target.value)}
                placeholder="Europe/Zurich"
              />
            </Field>
          </FieldGroup>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
            >
              {tCommon("cancel")}
            </Button>
            <Button type="button" onClick={save}>
              {tCommon("save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
