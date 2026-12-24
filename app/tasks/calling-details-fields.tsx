import { useContext, useId } from "react";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { youthGroups } from "@/lib/tasks/calling-details";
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
  const quorumLabel = quorums.find(q => q.value === draft.quorum)?.label;

  function changeDetails(next: CallingDetails) {
    if (!title.trim() || title === suggestedCallingTitle(draft, language)) {
      onTitleChange(suggestedCallingTitle(next, language));
    }
    onChange(next);
  }

  return (
    <FieldGroup className="gap-4">
      <TaskDetailSelect
        label="Organisation"
        options={organisations}
        value={draft.organisation}
        onChange={(organisation) => changeDetails({ kind: "calling", organisation })}
        autoFocus={autoFocus}
      />
      {showQuorum && (
        <TaskDetailSelect
          label="Quorum"
          options={[{ value: "none", label: "No specific quorum" }, ...quorums]}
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
          label="Role"
          options={[{ value: "none", label: "No preset role" }, ...roles]}
          value={draft.role ?? "none"}
          onChange={(value) => changeDetails({
            ...draft, role: value === "none" ? undefined : value,
            ageGroup: value.startsWith("adult_") ? undefined : draft.ageGroup,
          })}
        />
      )}
      {draft.organisation === "young_women" && !draft.role?.startsWith("adult_") && (
        <TaskDetailSelect
          label="Age group"
          options={[{ value: "none", label: "No specific age group" },
            ...youthGroups.map(g => ({ value: g.name, label: g.name }))]}
          value={draft.ageGroup ?? "none"}
          onChange={value => changeDetails({ ...draft, ageGroup: value === "none" ? undefined : value })}
        />
      )}
      {draft.organisation && (
        <Field className="gap-1.5">
          <FieldLabel htmlFor={titleId}>Calling title</FieldLabel>
          <Input
            id={titleId}
            className="min-h-11"
            value={title}
            onChange={(event) => onTitleChange(event.target.value)}
            placeholder={suggestedCallingTitle(draft, language) || "Enter a title (optional)"}
          />
          {!release && <FieldDescription>
            {audience === "ward" ? "Sustain in sacrament meeting."
              : audience === "age_group" ? "Sustain in the age group."
              : `Sustain in the ${quorumLabel ?? "Elders quorum"}.`}
          </FieldDescription>}
        </Field>
      )}
    </FieldGroup>
  );
}
