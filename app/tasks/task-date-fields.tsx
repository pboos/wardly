import { useTranslations } from "next-intl";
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
  const t = useTranslations("tasks.dateFields");
  return (
    <FieldGroup>
      <Field data-invalid={!!dueError}>
        <FieldLabel htmlFor="edit-due-date">{t("dueDate")}</FieldLabel>
        <div className="flex items-center gap-2">
          <Input id="edit-due-date" type="date" value={dueDate}
            onChange={(event) => onDueDateChange(event.target.value)}
            aria-invalid={!!dueError} aria-describedby={dueError ? "edit-due-error" : undefined} />
          <Button type="button" variant="ghost" size="sm" disabled={!dueDate}
            onClick={() => onDueDateChange("")} aria-label={t("clearDueDate")}>{t("clear")}</Button>
        </div>
        {dueError && <FieldError id="edit-due-error">{dueError}</FieldError>}
      </Field>
      <Field data-invalid={!!hideError}>
        <FieldLabel htmlFor="edit-hide-until">{t("hideUntil")}</FieldLabel>
        <div className="flex items-center gap-2">
          <Input id="edit-hide-until" value={hideUntil}
            onChange={(event) => onHideUntilChange(event.target.value)}
            placeholder={t("hidePlaceholder")} autoComplete="off"
            aria-invalid={!!hideError}
            aria-describedby={hideError ? "edit-hide-help edit-hide-error" : "edit-hide-help edit-hide-preview"} />
          <Button type="button" variant="ghost" size="sm" disabled={!hideUntil}
            onClick={() => onHideUntilChange("")} aria-label={t("clearHideUntil")}>{t("clear")}</Button>
        </div>
        <FieldDescription id="edit-hide-help">
          {t("hideHelp")}
        </FieldDescription>
        {!hideError && <FieldDescription id="edit-hide-preview" aria-live="polite">
          {hidePreview ?? t("hideBlank")}
        </FieldDescription>}
        {hideError && <FieldError id="edit-hide-error">{hideError}</FieldError>}
      </Field>
    </FieldGroup>
  );
}
