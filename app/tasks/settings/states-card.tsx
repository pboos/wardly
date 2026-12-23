"use client";
import { Combobox } from "@/components/ui/combobox";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  OWNER_ASSIGNMENT_VALUE,
  type StateAssignment,
} from "@/lib/tasks/assignment";
import type { TaskType } from "@/lib/tasks/types";
import { TaskTypeIcon } from "../task-type-icon";

const workflowNotes: Record<string, string> = {
  calling: "The role determines where it is sustained. The announcement step applies to youth leadership callings.",
  priesthood_aaronic: "The ordination step includes conferral when the task records a first conferral.",
  member_welcome: "Preparation depends on whether the member moved in or recently joined the Church.",
};

export function StatesCard({
  typeDef,
  userItems,
  onSave,
}: {
  typeDef: TaskType;
  userItems: { value: string; label: string }[];
  onSave: (taskType: string, state: string, assignment: StateAssignment) => void;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <TaskTypeIcon type={typeDef.type} />
          {typeDef.name}
        </CardTitle>
        {workflowNotes[typeDef.type] && <CardDescription>{workflowNotes[typeDef.type]}</CardDescription>}
      </CardHeader>
      <CardContent>
        <ul className="flex flex-col gap-2">
          {typeDef.states.map((s) => (
            <li
              key={s.state}
              className="flex flex-col gap-2 sm:flex-row sm:items-center"
            >
              <span className="text-sm sm:w-64">
                {typeDef.type === "calling" && s.state === "sustain" ? "Sustain" : s.label}
                {s.state_group === "closed" && (
                  <span className="ml-1.5 text-xs text-muted-foreground">
                    (closed)
                  </span>
                )}
              </span>
              <div className="sm:w-56">
                <Combobox
                  items={[
                    { value: OWNER_ASSIGNMENT_VALUE, label: "Owner" },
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
                  placeholder="Keep current assignee"
                  searchPlaceholder="Search users…"
                  emptyText="No users found."
                  clearable
                  clearLabel="Keep current"
                />
              </div>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
