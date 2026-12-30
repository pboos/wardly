"use client";
import type { TaskType, WardUser } from "@/lib/tasks/types";
import { useRouter } from "next/navigation";
import { useMemo, useTransition } from "react";
import { useTranslations } from "next-intl";
import { taskTypeName } from "@/lib/tasks/labels";
import { toast } from "sonner";
import { TaskTypeIcon } from "../task-type-icon";
import {
  updateStateAssignee as updateStateAssigneeAction,
  updateTaskType as updateTaskTypeAction,
} from "./actions";
import { useAppMutation } from "@/lib/actions/use-app-mutation";
import { StatesCard } from "./states-card";
import { CallingSettings } from "./calling-settings";
import { TaskTypeEditorRow } from "./task-type-editor-row";

export function TasksSettingsView({
  users,
  taskTypes,
}: {
  users: WardUser[];
  taskTypes: TaskType[];
}) {
  const { execute: updateStateAssignee } = useAppMutation(
    updateStateAssigneeAction,
  );
  const { execute: updateTaskType } = useAppMutation(updateTaskTypeAction);

  const t = useTranslations("tasks.settings");
  const tRoot = useTranslations();
  const router = useRouter();
  const [, start] = useTransition();

  const userItems = useMemo(
    () => users.map((u) => ({ value: u.id, label: u.name })),
    [users],
  );

  const dbTypes = taskTypes.filter((taskType) => taskType.source !== "default");
  const defaultTypes = taskTypes.filter(
    (taskType) => taskType.source === "default",
  );

  function run(fn: () => Promise<void>, okMsg: string) {
    start(async () => {
      try {
        await fn();
        toast.success(okMsg);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : t("actionFailed"), {
          action: { label: t("reload"), onClick: () => router.refresh() },
        });
      }
    });
  }

  // Show an assignment editor for every resolved lifecycle.
  const typesWithStates = taskTypes.filter((taskType) => taskType.states.length > 0);
  const calling = taskTypes.find((taskType) => taskType.type === "calling");

  return (
    <div className="flex flex-col gap-8">
      {calling && <CallingSettings setting={calling.configuration.aaronicSustaining ?? "quorum"} />}
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-medium">{t("taskTypes")}</h2>
        <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4">
          {dbTypes.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t("noDbTypes")}
            </p>
          ) : (
            <ul className="flex flex-col gap-3">
              {dbTypes.map((taskType) => (
                <TaskTypeEditorRow
                  key={taskType.type}
                  type={taskType.type}
                  name={taskType.name}
                  durationMinutes={taskType.configuration.durationMinutes}
                  onSave={(name, durationMinutes) =>
                    run(
                      () => updateTaskType(taskType.type, { name, durationMinutes }),
                      t("typeUpdated"),
                    )
                  }
                />
              ))}
            </ul>
          )}
          {defaultTypes.length > 0 && (
            <ul className="flex flex-col gap-1">
              {defaultTypes.map((taskType) => (
                <li
                  key={taskType.type}
                  className="flex items-center justify-between gap-3 text-sm text-muted-foreground"
                >
                  <span className="flex items-center gap-2">
                    <TaskTypeIcon type={taskType.type} />
                    {taskTypeName(taskType, tRoot)}
                  </span>
                  <span>{t("automatic")}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-medium">{t("states")}</h2>
        {typesWithStates.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t("noStates")}
          </p>
        ) : (
          <div className="flex flex-col gap-4">
            {typesWithStates.map((taskType) => (
              <StatesCard
                key={taskType.type}
                typeDef={taskType}
                userItems={userItems}
                onSave={(taskType, state, userId) =>
                  run(
                    () => updateStateAssignee(taskType, state, userId),
                    t("stateUpdated"),
                  )
                }
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
