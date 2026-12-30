"use client";
import { useTranslations } from "next-intl";
import { UserAssignee } from "@/components/user-assignee";
import type { Task } from "@/lib/tasks/types";
export function AssigneeCell({
  task,
  userItems,
  onUpdate,
  showName = false,
}: {
  showName?: boolean;
  task: Task;
  userItems: { value: string; label: string }[];
  onUpdate: (value: string | null) => void;
}) {
  const t = useTranslations("tasks.row");
  const name = task.assigned_user_id
    ? userItems.find((item) => item.value === task.assigned_user_id)?.label
      ?? task.assigned_user_name
    : null;

  return (
    <div className="flex min-w-0 items-center [&_button]:h-11 [&_button]:min-w-11 [&_button]:rounded-md [&_button]:px-2">
      <UserAssignee
        items={userItems}
        value={task.assigned_user_id}
        name={name}
        onChange={onUpdate}
        label={task.assigned_user_id ? t("changeAssignee") : t("assignUser")}
        showNameOnDesktop={showName}
      />
    </div>
  );
}
