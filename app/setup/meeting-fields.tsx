"use client";

import { useTranslations } from "next-intl";
import { WardTimeZoneField } from "@/components/ward-time-zone-field";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

export function MeetingFields({ timeZones }: { timeZones: string[] }) {
  const t = useTranslations("setup");
  return (
    <>
      <WardTimeZoneField timeZones={timeZones} />
      <Field>
        <FieldLabel htmlFor="sacramentStartTime">{t("sacramentStart")}</FieldLabel>
        <Input
          id="sacramentStartTime"
          name="sacramentStartTime"
          type="time"
          step={60}
          required
        />
        <FieldDescription>{t("sacramentStartDescription")}</FieldDescription>
      </Field>
    </>
  );
}
