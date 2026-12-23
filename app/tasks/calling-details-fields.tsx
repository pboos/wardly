import { useContext, useId } from "react";
import { suggestedCallingTitle } from "@/lib/tasks/calling-title";
import { TaskLanguage } from "./task-language";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { callingRoles, organisations, quorums, type CallingDetails } from "@/lib/tasks/details";
import { AARONIC_QUORUMS } from "./task-details-draft";
import { TaskDetailSelect } from "./task-detail-select";

export function CallingDetailsFields({
  draft,
  title,
  onChange,
  onTitleChange,
  autoFocus,
}: {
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

  function changeRole(role: string) {
    if (!title.trim() || title === suggestedCallingTitle(draft, language)) {
      onTitleChange(suggestedCallingTitle({ ...draft, role }, language));
    }
    onChange({ ...draft, role });
  }

  function resetRole() {
    if (title === suggestedCallingTitle(draft, language)) onTitleChange("");
  }

  return (
    <FieldGroup className="gap-4">
      <TaskDetailSelect
        label="Organisation"
        options={organisations}
        value={draft.organisation}
        onChange={(organisation) => {
          resetRole();
          onChange({ kind: "calling", organisation, role: "" });
        }}
        autoFocus={autoFocus}
      />
      {showQuorum && (
        <TaskDetailSelect
          label="Quorum"
          options={quorums}
          value={draft.quorum ?? ""}
          onChange={(quorum) => {
            resetRole();
            onChange({ ...draft, quorum, role: "" });
          }}
        />
      )}
      {draft.organisation && (!showQuorum || draft.quorum) && (
        <TaskDetailSelect label="Role" options={roles} value={draft.role} onChange={changeRole} />
      )}
      {(draft.role || title) && (
        <Field className="gap-1.5">
          <FieldLabel htmlFor={titleId}>Calling title</FieldLabel>
          <Input
            id={titleId}
            className="min-h-11"
            value={title}
            onChange={(event) => onTitleChange(event.target.value)}
            placeholder="Title to read when sustaining"
          />
        </Field>
      )}
    </FieldGroup>
  );
}
