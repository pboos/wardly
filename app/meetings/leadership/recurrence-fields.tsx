"use client";
import { useId } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { CalendarRule } from "@/lib/leadership-meetings/calendar";
import { ChoiceField } from "./choice-field";
import { weekdayName } from "./use-rule-label";
const ORDINALS = { 1: "first", 2: "second", 3: "third", 4: "fourth", 5: "fifth", [-1]: "last" } as const;
export function RecurrenceFields({
  value,
  onChange,
  scheduleOnly = false,
}: {
  value: CalendarRule;
  onChange: (value: CalendarRule) => void;
  scheduleOnly?: boolean;
}) {
  const id = useId();
  const t = useTranslations("leadershipMeetings.recurrence");
  const locale = useLocale();
  const weekdays = [0, 1, 2, 3, 4, 5, 6].map((day) => ({
    value: String(day),
    label: weekdayName(locale, day),
  }));
  const options = [
    { value: "once", label: t("kinds.once") },
    { value: "every_meeting", label: t("kinds.everyMeeting") },
    { value: "weeks", label: t("kinds.weeks") },
    { value: "months", label: t("kinds.months") },
    { value: "ordinal", label: t("kinds.ordinal") },
    { value: "annual", label: t("kinds.annual") },
  ].filter((o) => !scheduleOnly || ["weeks", "ordinal"].includes(o.value));
  function kindChanged(kind: string) {
    switch (kind) {
      case "once":
      case "every_meeting":
        onChange({ version: 1, kind });
        break;
      case "weeks":
        onChange({ version: 1, kind, interval: 1, weekday: 0 });
        break;
      case "months":
        onChange({ version: 1, kind, interval: 1, day: 15 });
        break;
      case "ordinal":
        onChange({ version: 1, kind, interval: 1, weekday: 0, ordinal: 1 });
        break;
      case "annual":
        onChange({ version: 1, kind, month: 11, day: 1 });
        break;
    }
  }
  return (
    <>
      <ChoiceField
        id={`${id}-kind`}
        label={scheduleOnly ? t("pattern") : t("repeat")}
        value={value.kind}
        onChange={kindChanged}
        options={options}
      />
      {"interval" in value && (
        <Field>
          <FieldLabel htmlFor={`${id}-interval`}>
            {value.kind === "weeks" ? t("intervalWeeks") : t("intervalMonths")}
          </FieldLabel>
          <Input
            id={`${id}-interval`}
            type="number"
            min={1}
            max={value.kind === "weeks" ? 52 : 24}
            value={value.interval}
            onChange={(e) =>
              onChange({ ...value, interval: Number(e.target.value) })
            }
          />
        </Field>
      )}
      {"weekday" in value && (
        <ChoiceField
          id={`${id}-weekday`}
          label={t("weekday")}
          value={String(value.weekday)}
          onChange={(v) => onChange({ ...value, weekday: Number(v) })}
          options={weekdays}
        />
      )}
      {value.kind === "ordinal" && (
        <ChoiceField
          id={`${id}-ordinal`}
          label={t("whichWeek")}
          value={String(value.ordinal)}
          onChange={(v) => onChange({ ...value, ordinal: Number(v) })}
          options={(scheduleOnly ? [1, 2, 3, 4, -1] : [1, 2, 3, 4, 5, -1]).map(
            (n) => ({
              value: String(n),
              label: t("ordinalOption", { ordinal: ORDINALS[n as keyof typeof ORDINALS] }),
            }),
          )}
        />
      )}
      {value.kind === "annual" && (
        <Field>
          <FieldLabel htmlFor={`${id}-month`}>{t("month")}</FieldLabel>
          <Input
            id={`${id}-month`}
            type="number"
            min={1}
            max={12}
            value={value.month}
            onChange={(e) =>
              onChange({ ...value, month: Number(e.target.value) })
            }
          />
        </Field>
      )}
      {"day" in value && (
        <Field>
          <FieldLabel htmlFor={`${id}-day`}>{t("day")}</FieldLabel>
          <Input
            id={`${id}-day`}
            type="number"
            min={1}
            max={31}
            value={value.day}
            onChange={(e) =>
              onChange({ ...value, day: Number(e.target.value) })
            }
          />
          <p className="text-sm text-muted-foreground">
            {t("dayHint")}
          </p>
        </Field>
      )}
    </>
  );
}
