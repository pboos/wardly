"use client";
import { useTranslations } from "next-intl";
import { FieldDescription, FieldGroup, FieldSet } from "@/components/ui/field";
import type {
  AgendaRow,
  LeadershipData,
} from "@/lib/leadership-meetings/loaders";
import type { MeetingCommand } from "@/lib/leadership-meetings/types";
import { ChoiceField } from "./choice-field";
export function DiscussionAssignment({
  item,
  data,
  editable,
  pending,
  onSave,
}: {
  item: AgendaRow;
  data: LeadershipData;
  editable: boolean;
  pending: boolean;
  onSave: (command: MeetingCommand) => Promise<boolean>;
}) {
  const t = useTranslations("leadershipMeetings.assignment");
  const defaultName =
    data.users.find((user) => user.id === item.defaultAssignedUserId)?.name ??
    t("unassigned");
  if (!editable)
    return (
      <p className="text-sm text-muted-foreground">
        {t("assignedToValue", {
          name:
            data.users.find((user) => user.id === item.assignedUserId)?.name ??
            t("unassigned"),
        })}
      </p>
    );
  return (
    <FieldSet disabled={pending}>
      <FieldGroup>
        <ChoiceField
          id="discussion-assignee"
          label={t("assignedTo")}
          value={
            !item.assignmentOverridden &&
            item.assignedUserId === item.defaultAssignedUserId
              ? "default"
              : (item.assignedUserId ?? "unassigned")
          }
          onChange={(value) => {
            void onSave({
              kind: "assign",
              itemId: item.id,
              assignment:
                value === "default"
                  ? { kind: "default" }
                  : {
                      kind: "override",
                      userId: value === "unassigned" ? null : value,
                    },
            });
          }}
          options={[
            {
              value: "default",
              label: t(item.repeating ? "useRecurringDefault" : "useDefault", { name: defaultName }),
            },
            { value: "unassigned", label: t("unassigned") },
            ...data.users.map((user) => ({ value: user.id, label: user.name })),
          ]}
        />
        <FieldDescription>
          {t("thisDiscussionOnly")}
        </FieldDescription>
      </FieldGroup>
    </FieldSet>
  );
}
