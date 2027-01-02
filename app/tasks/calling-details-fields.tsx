import { useContext, useId } from "react";
import { useTranslations } from "next-intl";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { youthGroups } from "@/lib/tasks/calling-details";
import { groupLabel, organisationLabel, positionName, quorumLabel, type Translator } from "@/lib/callings/labels";
import { suggestedCallingTitle } from "@/lib/tasks/calling-title";
import { callingAudience, callingRoles, organisations, quorums, type CallingDetails } from "@/lib/tasks/details";
import { AARONIC_QUORUMS } from "./task-details-draft";
import { TaskDetailSelect } from "./task-detail-select";
import { TaskLanguage } from "./task-language";

export function CallingDetailsFields({
  release,
  draft,
  title,
  onChange,
  onTitleChange,
  autoFocus,
}: {
  release?: boolean;
  draft: CallingDetails;
  title: string;
  onChange: (draft: CallingDetails) => void;
  onTitleChange: (title: string) => void;
  autoFocus?: boolean;
}) {
  const titleId = useId();
  const language = useContext(TaskLanguage);
  const showQuorum = draft.organisation === AARONIC_QUORUMS;
  const roles = callingRoles(draft.organisation, draft.quorum);
  const audience = callingAudience(draft);
  const t = useTranslations("tasks.details.calling");
  const tRoot = useTranslations() as Translator;

  function changeDetails(next: CallingDetails) {
    if (!title.trim() || title === suggestedCallingTitle(draft, language)) {
      onTitleChange(suggestedCallingTitle(next, language));
    }
    onChange(next);
  }

  return (
    <FieldGroup className="gap-4">
      <TaskDetailSelect
        label={t("organisation")}
        options={organisations.map(({ value }) => ({ value, label: organisationLabel(value, tRoot) }))}
        value={draft.organisation}
        onChange={(organisation) => changeDetails({ kind: "calling", organisation })}
        autoFocus={autoFocus}
      />
      {showQuorum && (
        <TaskDetailSelect
          label={t("quorum")}
          options={[{ value: "none", label: t("noQuorum") }, ...quorums.map(({ value }) => ({ value, label: quorumLabel(value, tRoot) }))]}
          value={draft.quorum ?? "none"}
          onChange={(value) => {
            const quorum = value === "none" ? undefined : value;
            const role = callingRoles(draft.organisation, quorum).find(r => r.value === draft.role)?.value;
            changeDetails({ ...draft, quorum, role });
          }}
        />
      )}
      {roles.length > 0 && (
        <TaskDetailSelect
          label={t("role")}
          options={[{ value: "none", label: t("noRole") }, ...roles.map(({ value }) => ({
            value, label: positionName({ organisation: draft.organisation, quorum: draft.quorum, role: value }, tRoot),
          }))]}
          value={draft.role ?? "none"}
          onChange={(value) => changeDetails({
            ...draft, role: value === "none" ? undefined : value,
            ageGroup: value.startsWith("adult_") ? undefined : draft.ageGroup,
          })}
        />
      )}
      {draft.organisation === "young_women" && !draft.role?.startsWith("adult_") && (
        <TaskDetailSelect
          label={t("ageGroup")}
          options={[{ value: "none", label: t("noAgeGroup") },
            ...youthGroups.map(g => ({ value: g.name, label: groupLabel(g.name, tRoot) }))]}
          value={draft.ageGroup ?? "none"}
          onChange={value => changeDetails({ ...draft, ageGroup: value === "none" ? undefined : value })}
        />
      )}
      {draft.organisation && (
        <Field className="gap-1.5">
          <FieldLabel htmlFor={titleId}>{t("title")}</FieldLabel>
          <Input
            id={titleId}
            className="min-h-11"
            value={title}
            onChange={(event) => onTitleChange(event.target.value)}
            placeholder={suggestedCallingTitle(draft, language) || t("titlePlaceholder")}
          />
          {!release && <FieldDescription>
            {audience === "ward" ? t("sustainWard")
              : audience === "age_group" ? t("sustainAgeGroup")
              : t("sustainQuorum", { quorum: draft.quorum ?? "elders" })}
          </FieldDescription>}
        </Field>
      )}
    </FieldGroup>
  );
}
