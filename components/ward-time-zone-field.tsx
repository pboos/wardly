"use client";

import { useState, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { Combobox } from "@/components/ui/combobox";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

const subscribe = () => () => {};
const browserZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
const serverZone = () => "";

export function WardTimeZoneField({
  timeZones,
  defaultValue,
  disabled = false,
}: {
  timeZones: string[];
  defaultValue?: string;
  disabled?: boolean;
}) {
  const t = useTranslations("timeZone");
  const detected = useSyncExternalStore(subscribe, browserZone, serverZone);
  const [selected, setSelected] = useState<string | null>(null);
  const timeZone = selected ?? defaultValue ?? detected;
  const zones = [
    ...new Set([...timeZones, "UTC", timeZone].filter(Boolean)),
  ].sort();

  return (
    <Field data-disabled={disabled}>
      <FieldLabel htmlFor="timeZone">{t("label")}</FieldLabel>
      <Combobox
        id="timeZone"
        items={zones.map((value) => ({ value, label: value }))}
        value={timeZone}
        onChange={setSelected}
        disabled={disabled}
        placeholder={t("placeholder")}
        searchPlaceholder={t("searchPlaceholder")}
        emptyText={t("empty")}
      />
      <Input type="hidden" name="timeZone" value={timeZone} />
      {defaultValue === undefined && (
        <FieldDescription>{t("detected")}</FieldDescription>
      )}
    </Field>
  );
}
