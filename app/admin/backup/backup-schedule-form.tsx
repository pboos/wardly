"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
import { BACKUP_SCHEDULES } from "@/lib/backup/schedule";
import { saveBackupSettings as saveBackupSettingsAction } from "./actions";

const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6];

export function BackupScheduleForm({
  setting,
}: {
  setting: { schedule: string; time: string; weekday: number; retention: number };
}) {
  const t = useTranslations("admin.backup");
  const { execute: saveBackupSettings } = useAppMutation(saveBackupSettingsAction);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [schedule, setSchedule] = useState(setting.schedule);
  const weekdayName = new Intl.DateTimeFormat(undefined, { weekday: "long" });

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("scheduleTitle")}</CardTitle>
        <CardDescription>{t("scheduleDescription")}</CardDescription>
      </CardHeader>
      <CardContent>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (pending) return;
            const data = new FormData(event.currentTarget);
            setError(null);
            startTransition(async () => {
              try {
                await saveBackupSettings(data);
                toast.success(t("saved"));
              } catch (failure) {
                setError(failure instanceof Error ? failure.message : t("saveError"));
              }
            });
          }}
        >
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="backup-schedule">{t("schedule")}</FieldLabel>
              <Select
                name="schedule"
                value={schedule}
                onValueChange={setSchedule}
                disabled={pending}
              >
                <SelectTrigger id="backup-schedule" className="w-full sm:w-80">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {BACKUP_SCHEDULES.map((value) => (
                      <SelectItem key={value} value={value}>
                        {t(`schedules.${value}`)}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field hidden={schedule !== "daily" && schedule !== "weekly"}>
                <FieldLabel htmlFor="backup-time">{t("time")}</FieldLabel>
                <Input
                  id="backup-time"
                  name="time"
                  type="time"
                  defaultValue={setting.time}
                  required
                  disabled={pending}
                />
              </Field>
              <Field hidden={schedule !== "weekly"}>
                <FieldLabel htmlFor="backup-weekday">{t("weekday")}</FieldLabel>
                <Select
                  name="weekday"
                  defaultValue={String(setting.weekday)}
                  disabled={pending}
                >
                  <SelectTrigger id="backup-weekday" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {WEEKDAYS.map((day) => (
                        <SelectItem key={day} value={String(day)}>
                          {/* 2023-01-01 was a Sunday. */}
                          {weekdayName.format(new Date(Date.UTC(2023, 0, 1 + day, 12)))}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>
            </div>
            <Field>
              <FieldLabel htmlFor="backup-retention">{t("retention")}</FieldLabel>
              <Input
                id="backup-retention"
                name="retention"
                type="number"
                min={1}
                max={365}
                defaultValue={setting.retention}
                required
                disabled={pending}
                className="w-32"
              />
              <FieldDescription>{t("retentionDescription")}</FieldDescription>
            </Field>
            {error && <FieldError>{error}</FieldError>}
            <div>
              <Button type="submit" disabled={pending}>
                {pending ? t("saving") : t("save")}
              </Button>
            </div>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  );
}
