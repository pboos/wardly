import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

export function TaskDateFields({
  dueDate, hideUntil, onDueDateChange, onHideUntilChange, dueError, hideError, hidePreview,
}: {
  dueDate: string;
  hideUntil: string;
  onDueDateChange: (value: string) => void;
  onHideUntilChange: (value: string) => void;
  dueError: string | null;
  hideError: string | null;
  hidePreview: string | null;
}) {
  return (
    <FieldGroup>
      <Field data-invalid={!!dueError}>
        <FieldLabel htmlFor="edit-due-date">Due date</FieldLabel>
        <div className="flex items-center gap-2">
          <Input id="edit-due-date" type="date" value={dueDate}
            onChange={(event) => onDueDateChange(event.target.value)}
            aria-invalid={!!dueError} aria-describedby={dueError ? "edit-due-error" : undefined} />
          <Button type="button" variant="ghost" size="sm" disabled={!dueDate}
            onClick={() => onDueDateChange("")} aria-label="Clear due date">Clear</Button>
        </div>
        {dueError && <FieldError id="edit-due-error">{dueError}</FieldError>}
      </Field>
      <Field data-invalid={!!hideError}>
        <FieldLabel htmlFor="edit-hide-until">Hide until</FieldLabel>
        <div className="flex items-center gap-2">
          <Input id="edit-hide-until" value={hideUntil}
            onChange={(event) => onHideUntilChange(event.target.value)}
            placeholder="YYYY-MM-DD or 5d, 2w, 1m" autoComplete="off"
            aria-invalid={!!hideError}
            aria-describedby={hideError ? "edit-hide-help edit-hide-error" : "edit-hide-help edit-hide-preview"} />
          <Button type="button" variant="ghost" size="sm" disabled={!hideUntil}
            onClick={() => onHideUntilChange("")} aria-label="Clear hide until date">Clear</Button>
        </div>
        <FieldDescription id="edit-hide-help">
          Enter a date (YYYY-MM-DD) or days, weeks, or months from today in the ward’s time zone.
        </FieldDescription>
        {!hideError && <FieldDescription id="edit-hide-preview" aria-live="polite">
          {hidePreview ?? "Leave blank to keep the task visible."}
        </FieldDescription>}
        {hideError && <FieldError id="edit-hide-error">{hideError}</FieldError>}
      </Field>
    </FieldGroup>
  );
}
