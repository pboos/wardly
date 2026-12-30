import { useId } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { eligibleOffices, type AaronicDetails } from "@/lib/tasks/details";
import {
  changeOrdinationYear,
  type AaronicDetailsDraft,
} from "./task-details-draft";
import { TaskDetailSelect } from "./task-detail-select";

export function AaronicDetailsFields({
  draft,
  currentYear,
  birthYear,
  onChange,
  autoFocus,
}: {
  draft: AaronicDetailsDraft;
  currentYear: number;
  birthYear: number | null;
  onChange: (draft: AaronicDetailsDraft) => void;
  autoFocus?: boolean;
}) {
  const yearId = useId();
  const t = useTranslations("tasks.details");
  const year = Number(draft.ordinationYear);
  const validYear = /^\d{4}$/.test(draft.ordinationYear) && year >= 1000;
  const choices = eligibleOffices(birthYear, year);

  function changeYear(year: string) {
    if (draft.ordinationYear !== year) onChange(changeOrdinationYear(draft, year, birthYear));
  }

  return (
    <FieldGroup className="gap-4">
      <Field className="gap-1.5">
        <FieldLabel htmlFor={yearId}>{t("aaronic.year")}</FieldLabel>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            id={yearId}
            className="min-h-11 w-24"
            type="number"
            min={1000}
            max={9999}
            inputMode="numeric"
            value={draft.ordinationYear}
            autoFocus={autoFocus && choices.length === 0}
            onChange={(event) => changeYear(event.target.value)}
          />
          <Button type="button" variant={year === currentYear ? "secondary" : "outline"} aria-pressed={year === currentYear} className="min-h-11" onClick={() => changeYear(String(currentYear))}>
            {currentYear}
          </Button>
          <Button type="button" variant={year === currentYear + 1 ? "secondary" : "outline"} aria-pressed={year === currentYear + 1} className="min-h-11" onClick={() => changeYear(String(currentYear + 1))}>
            {currentYear + 1}
          </Button>
        </div>
        {validYear && choices.length > 0 && (
          <FieldDescription>
            {birthYear === null ? t("aaronic.noBirthDate") : t("aaronic.turnsAge", { age: year - birthYear, year: String(year) })}
          </FieldDescription>
        )}
      </Field>
      {!validYear ? (
        <FieldDescription>{t("aaronic.enterYear")}</FieldDescription>
      ) : choices.length === 0 ? (
        <FieldDescription>{t("aaronic.eligibleFrom", { year: birthYear === null ? "" : String(birthYear + 12) })}</FieldDescription>
      ) : (
        <TaskDetailSelect<AaronicDetails["office"]>
          label={t("aaronic.office")}
          options={choices.map((choice) => ({ ...choice, label: t(`offices.${choice.value}`) }))}
          value={draft.office}
          autoFocus={autoFocus}
          onChange={(office) => onChange({
            ...draft,
            office,
            firstConferral: office === "deacon" || draft.office === "deacon" ? null : draft.firstConferral,
          })}
        />
      )}
      {draft.office === "deacon" ? (
        <FieldDescription>{t("aaronic.deaconNote")}</FieldDescription>
      ) : draft.office && (
        <TaskDetailSelect
          label={t("aaronic.firstConferral")}
          options={[
            { value: "yes", label: t("aaronic.conferYes") },
            { value: "no", label: t("aaronic.conferNo") },
          ]}
          value={draft.firstConferral === null ? "" : draft.firstConferral ? "yes" : "no"}
          onChange={(value) => onChange({ ...draft, firstConferral: value === "yes" })}
        />
      )}
    </FieldGroup>
  );
}
