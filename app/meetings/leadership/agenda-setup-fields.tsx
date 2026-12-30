"use client";
import { useTranslations } from "next-intl";
import { Field, FieldLabel } from "@/components/ui/field";
import { useFormatDate } from "@/components/use-format-date";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import {
  addDays,
  assignMeeting,
  datesBetween,
  parseRule,
} from "@/lib/leadership-meetings/calendar";
import {
  MAX_AGENDA_MINUTES,
  MAX_INSTRUCTIONS_LENGTH,
  type AgendaInput,
} from "@/lib/leadership-meetings/types";
import type { LeadershipData } from "@/lib/leadership-meetings/loaders";
import { ChoiceField } from "./choice-field";
import { RecurrenceFields } from "./recurrence-fields";
export function AgendaSetupFields({
  draft,
  setDraft,
  scope,
  setScope,
  editing,
  data,
}: {
  draft: AgendaInput;
  setDraft: (input: AgendaInput) => void;
  scope: "this" | "future";
  setScope: (scope: "this" | "future") => void;
  editing: boolean;
  data: LeadershipData;
}) {
  const t = useTranslations("leadershipMeetings.editor");
  const formatDate = useFormatDate();
  let preview: { due: string; assigned?: string }[] = [];
  try {
    const rule = parseRule(draft.recurrence);
    const dates =
      rule.kind === "every_meeting"
        ? data.meetings
            .filter((m) => m.date >= draft.anchorDate && m.status === "planned")
            .map((m) => m.date)
        : datesBetween(
            rule,
            draft.anchorDate,
            draft.anchorDate,
            addDays(draft.anchorDate, 3 * 366),
          );
    preview = dates.slice(0, 3).map((due) => ({
      due,
      assigned: assignMeeting(
        due,
        data.meetings.map((m) =>
          m.date < data.today && m.status === "planned"
            ? { ...m, status: "past" }
            : m,
        ),
      )?.date,
    }));
  } catch {
    preview = [];
  }
  return (
    <>
      <Field>
        <FieldLabel htmlFor="agenda-title">{t("topic")}</FieldLabel>
        <Input
          id="agenda-title"
          autoFocus
          required
          maxLength={200}
          value={draft.title}
          onChange={(e) => setDraft({ ...draft, title: e.target.value })}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="agenda-instructions">
          {t("instructions")}
        </FieldLabel>
        <Textarea
          id="agenda-instructions"
          rows={4}
          maxLength={MAX_INSTRUCTIONS_LENGTH}
          value={draft.instructions ?? ""}
          onChange={(event) =>
            setDraft({ ...draft, instructions: event.target.value })
          }
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="agenda-minutes">{t("plannedMinutes")}</FieldLabel>
        <Input
          id="agenda-minutes"
          type="number"
          required
          min={1}
          max={MAX_AGENDA_MINUTES}
          value={draft.durationMinutes}
          onChange={(e) =>
            setDraft({
              ...draft,
              durationMinutes: Number(e.target.value),
            })
          }
        />
      </Field>
      {editing && (
        <ChoiceField
          id="agenda-scope"
          label={t("editScope")}
          value={scope}
          onChange={(v) => setScope(v === "future" ? "future" : "this")}
          options={[
            { value: "this", label: t("editThis") },
            { value: "future", label: t("editSeries") },
          ]}
        />
      )}
      {(!editing || scope === "future") && (
        <>
          <Field>
            <FieldLabel htmlFor="agenda-anchor">
              {t("anchorDate")}
            </FieldLabel>
            <Input
              id="agenda-anchor"
              type="date"
              required
              value={draft.anchorDate}
              onChange={(e) =>
                setDraft({ ...draft, anchorDate: e.target.value })
              }
            />
          </Field>
          <ChoiceField
            id="agenda-default-assignee"
            label={
              draft.recurrence.kind === "once"
                ? t("assignedTo")
                : t("defaultAssignee")
            }
            value={draft.defaultAssignedUserId ?? "unassigned"}
            onChange={(value) =>
              setDraft({
                ...draft,
                defaultAssignedUserId: value === "unassigned" ? null : value,
              })
            }
            options={[
              { value: "unassigned", label: t("unassigned") },
              ...data.users.map((user) => ({
                value: user.id,
                label: user.name,
              })),
            ]}
          />
          <RecurrenceFields
            value={draft.recurrence}
            onChange={(recurrence) => setDraft({ ...draft, recurrence })}
          />
          <div className="text-sm text-muted-foreground">
            <p>
              {t("placementHelp")}
            </p>
            <ul className="mt-2 list-disc pl-5">
              {preview.map((p) => (
                <li key={p.due}>
                  {p.assigned
                    ? t("previewAssigned", {
                        due: formatDate.calendar(p.due),
                        meeting: formatDate.calendar(p.assigned),
                      })
                    : t("previewUnassigned", { due: formatDate.calendar(p.due) })}
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </>
  );
}
