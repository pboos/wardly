import { useId } from "react";
import { useTranslations } from "next-intl";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { welcomeReasons, type TaskDetailsDraft } from "./task-details-draft";
import { CallingDetailsFields } from "./calling-details-fields";
import { AaronicDetailsFields } from "./aaronic-details-fields";
import { TaskDetailSelect } from "./task-detail-select";

export function TaskDetailsFields({
  release,
  draft,
  title,
  memberId,
  birthYear,
  currentYear,
  onChange,
  onTitleChange,
  autoFocus,
}: {
  release?: boolean;
  draft: TaskDetailsDraft;
  title: string;
  memberId: string | null;
  birthYear: number | null;
  currentYear: number;
  onChange: (draft: TaskDetailsDraft) => void;
  onTitleChange: (title: string) => void;
  autoFocus?: boolean;
}) {
  const nameId = useId();
  const t = useTranslations("tasks.details");
  if (draft.kind === "calling") {
    return <CallingDetailsFields release={release} draft={draft} title={title} onChange={onChange} onTitleChange={onTitleChange} autoFocus={autoFocus} />;
  }
  if (draft.kind === "priesthood_aaronic") {
    return <AaronicDetailsFields draft={draft} birthYear={birthYear} currentYear={currentYear} onChange={onChange} autoFocus={autoFocus} />;
  }
  return (
    <FieldGroup className="gap-4">
      <TaskDetailSelect
        label={t("welcomeReason")}
        value={draft.reason}
        options={welcomeReasons.map((reason) => ({ ...reason, label: t(`welcomeReasons.${reason.value}`) }))}
        autoFocus={autoFocus}
        onChange={(reason) => onChange({ ...draft, reason })}
      />
      {!memberId && (
        <Field className="gap-1.5">
          <FieldLabel htmlFor={nameId}>{t("name")}</FieldLabel>
          <Input id={nameId} className="min-h-11" value={title} onChange={(event) => onTitleChange(event.target.value)} />
        </Field>
      )}
    </FieldGroup>
  );
}
