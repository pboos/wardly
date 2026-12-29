"use client";

import { useTranslations } from "next-intl";
import { useFormatDate } from "@/components/use-format-date";
import type { FieldChanges } from "./sync-model";

const LABELED_FIELDS = new Set([
  "external_uuid",
  "first_name",
  "last_name",
  "gender",
  "birth_date",
  "email",
  "is_baptized",
  "external_household_uuid",
  "external_household_role",
]);

export function FieldChangeList({ changes }: { changes: FieldChanges }) {
  const t = useTranslations("admin.sync");
  const { calendar } = useFormatDate();
  const entries = Object.entries(changes);
  if (entries.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">{t("noFieldChanges")}</p>
    );
  }
  const show = (field: string, value: string | boolean | null) => {
    if (typeof value === "boolean") return t(value ? "yes" : "no");
    if (!value) return "∅";
    return field === "birth_date" ? calendar(value) : value;
  };
  return (
    <div className="flex flex-col gap-0.5 pl-4">
      {entries.map(([field, change]) => (
        <div key={field} className="text-xs break-words text-muted-foreground">
          {t.rich("fieldChange", {
            field: LABELED_FIELDS.has(field)
              ? t(`fields.${field}` as "fields.email")
              : field,
            from: show(field, change.from),
            to: show(field, change.to),
            mono: (chunks) => <span className="font-mono">{chunks}</span>,
          })}
        </div>
      ))}
    </div>
  );
}
