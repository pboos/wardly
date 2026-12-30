"use client";
import { useTranslations } from "next-intl";
import { Combobox } from "@/components/ui/combobox";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  OWNER_ASSIGNMENT_VALUE,
  type StateAssignment,
} from "@/lib/tasks/assignment";
import { taskStateLabel, taskTypeName } from "@/lib/tasks/labels";
import type { TaskType } from "@/lib/tasks/types";
import { TaskTypeIcon } from "../task-type-icon";

const workflowNoteTypes = new Set(["calling", "priesthood_aaronic", "member_welcome"]);

export function StatesCard({
  typeDef,
  userItems,
  onSave,
}: {
  typeDef: TaskType;
  userItems: { value: string; label: string }[];
  onSave: (taskType: string, state: string, assignment: StateAssignment) => void;
}) {
  const t = useTranslations("tasks.settings");
  const tRoot = useTranslations();
  const tAssignee = useTranslations("assignee");
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <TaskTypeIcon type={typeDef.type} />
          {taskTypeName(typeDef, tRoot)}
        </CardTitle>
        {workflowNoteTypes.has(typeDef.type) && <CardDescription>{t(`workflowNotes.${typeDef.type}`)}</CardDescription>}
      </CardHeader>
      <CardContent>
        <ul className="flex flex-col gap-2">
          {typeDef.states.map((s) => (
            <li
              key={s.state}
              className="flex flex-col gap-2 sm:flex-row sm:items-center"
            >
              <span className="text-sm sm:w-64">
                {typeDef.type === "calling" && s.state === "sustain"
                  ? t("callingSustain") : taskStateLabel(typeDef, s.state, tRoot)}
                {s.state_group === "closed" && (
                  <span className="ml-1.5 text-xs text-muted-foreground">
                    {t("closed")}
                  </span>
                )}
              </span>
              <div className="sm:w-56">
                <Combobox
                  items={[
                    { value: OWNER_ASSIGNMENT_VALUE, label: t("owner") },
                    ...userItems,
                  ]}
                  value={s.assign_to_owner
                    ? OWNER_ASSIGNMENT_VALUE : s.assign_to_user_id}
                  onChange={(value) => onSave(typeDef.type, s.state,
                    value === null
                      ? { kind: "keep" }
                      : value === OWNER_ASSIGNMENT_VALUE
                        ? { kind: "owner" }
                        : { kind: "user", userId: value },
                  )}
                  placeholder={t("keepAssignee")}
                  searchPlaceholder={tAssignee("searchPlaceholder")}
                  emptyText={tAssignee("empty")}
                  clearable
                  clearLabel={t("keepCurrent")}
                />
              </div>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
