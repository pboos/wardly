"use client";
import { Label } from "@/components/ui/label";
import { Combobox } from "@/components/ui/combobox";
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
  const typeItems = taskTypes.map((t) => ({
    value: t.type,
    label: t.name,
    icon: <TaskTypeIcon type={t.type} />,
  }));
  const selectedType =
    typeof filter === "string" && filter !== "all" && filter !== "mine"
      ? filter
      : null;

  return (
    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
      <div role="group" aria-label="Task filters" className="flex items-center rounded-md bg-muted p-0.5">
        <ToggleButton
          active={filter === "all"}
          onClick={() => onFilterChange("all")}
        >
          All
        </ToggleButton>
        <ToggleButton
          active={filter === "mine"}
          onClick={() => onFilterChange("mine")}
        >
          Mine
        </ToggleButton>
      </div>
      {typeItems.length > 0 && (
        <div className="min-w-28 max-w-80 flex-1">
          <Label htmlFor="tasks-type-filter" className="sr-only">Filter by type</Label>
          <Combobox
            id="tasks-type-filter"
            items={typeItems}
            value={selectedType}
            onChange={(v) => onFilterChange(v ?? "all")}
            placeholder="Filter by type"
            searchPlaceholder="Search types…"
            emptyText="No types found."
            popoverClassName="w-max min-w-[var(--radix-popover-trigger-width)] max-w-[calc(100vw-2rem)]"
            itemLabelClassName="truncate"
            clearable
            clearLabel="All types"
          />
        </div>
      )}
    </div>
  );
}
