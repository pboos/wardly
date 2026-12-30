"use client";
import { useTranslations } from "next-intl";
import { Label } from "@/components/ui/label";
import { Combobox } from "@/components/ui/combobox";
import { taskTypeName } from "@/lib/tasks/labels";
import type { TaskType } from "@/lib/tasks/types";
import { TaskTypeIcon } from "./task-type-icon";
import { ToggleButton } from "./toggle-button";
type Filter = "all" | "mine" | string;
export function Filters({
  filter,
  onFilterChange,
  taskTypes,
}: {
  filter: Filter;
  onFilterChange: (f: Filter) => void;
  taskTypes: TaskType[];
}) {
  const t = useTranslations("tasks.filters");
  const tRoot = useTranslations();
  const typeItems = taskTypes.map((taskType) => ({
    value: taskType.type,
    label: taskTypeName(taskType, tRoot),
    icon: <TaskTypeIcon type={taskType.type} />,
  }));
  const selectedType =
    typeof filter === "string" && filter !== "all" && filter !== "mine"
      ? filter
      : null;

  return (
    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
      <div role="group" aria-label={t("label")} className="flex items-center rounded-md bg-muted p-0.5">
        <ToggleButton
          active={filter === "all"}
          onClick={() => onFilterChange("all")}
        >
          {t("all")}
        </ToggleButton>
        <ToggleButton
          active={filter === "mine"}
          onClick={() => onFilterChange("mine")}
        >
          {t("mine")}
        </ToggleButton>
      </div>
      {typeItems.length > 0 && (
        <div className="min-w-28 max-w-80 flex-1">
          <Label htmlFor="tasks-type-filter" className="sr-only">{t("byType")}</Label>
          <Combobox
            id="tasks-type-filter"
            items={typeItems}
            value={selectedType}
            onChange={(v) => onFilterChange(v ?? "all")}
            placeholder={t("byType")}
            searchPlaceholder={t("searchTypes")}
            emptyText={t("noTypes")}
            popoverClassName="w-max min-w-[var(--radix-popover-trigger-width)] max-w-[calc(100vw-2rem)]"
            itemLabelClassName="truncate"
            clearable
            clearLabel={t("allTypes")}
          />
        </div>
      )}
    </div>
  );
}
