"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { IconLayoutGrid, IconSettings } from "@tabler/icons-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { Task, TaskType, WardMember, WardUser } from "@/lib/tasks/types";
import { AddTaskButton } from "./add-task-button";
import { Filters } from "./filters";
import { QuorumScripts } from "./quorum-scripts";
import { TaskLanguage } from "./task-language";
import { TasksList } from "./tasks-list";
import { useWardToday } from "./use-ward-today";

const GROUP_BY_TYPE_KEY = "wardly.tasks.groupByType";

export function TasksView({
  activeTasks,
  pastTasks,
  users,
  members,
  taskTypes,
  currentUserId,
  timeZone,
  initialToday,
  language,
  initialTaskId,
  initialFilter = "all",
}: {
  activeTasks: Task[];
  pastTasks: Task[];
  users: WardUser[];
  members: WardMember[];
  taskTypes: TaskType[];
  currentUserId: string;
  timeZone: string;
  initialToday: string;
  language: "en" | "de";
  initialTaskId?: string;
  initialFilter?: "all" | "mine";
}) {
  const today = useWardToday(timeZone, initialToday);
  const t = useTranslations("tasks.view");
  const enabledTaskTypes = taskTypes.filter((taskType) => taskType.enabled);

  const [filter, setFilter] = useState<string>(initialFilter);
  const [grouped, setGrouped] = useState(false);

  useEffect(() => {
    try {
      // Restore this browser's preference after hydration.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setGrouped(localStorage.getItem(GROUP_BY_TYPE_KEY) === "true");
    } catch {
      // Storage can be blocked in a private browsing session.
    }
  }, []);

  function toggleGrouping() {
    const next = !grouped;
    setGrouped(next);
    try {
      localStorage.setItem(GROUP_BY_TYPE_KEY, String(next));
    } catch {
      // The current page still uses the selected layout.
    }
  }

  return (
    <TaskLanguage value={language}>
      <div className="-mt-4 flex flex-col gap-3 md:mt-0 md:gap-4">
        <header className="flex items-center justify-between gap-4">
          <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
          <div className="flex items-center gap-1">
            <Button
              type="button"
              size="icon"
              variant={grouped ? "secondary" : "ghost"}
              aria-label={t("groupByType")}
              aria-pressed={grouped}
              title={grouped ? t("compactRows") : t("groupByType")}
              onClick={toggleGrouping}
            >
              <IconLayoutGrid />
            </Button>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/tasks/settings" aria-label={t("settingsLabel")}>
                <IconSettings />
                <span className="hidden sm:inline">{t("settings")}</span>
              </Link>
            </Button>
          </div>
        </header>
        <div className="flex items-start justify-between gap-3">
          <Filters
            filter={filter}
            onFilterChange={setFilter}
            taskTypes={enabledTaskTypes}
          />
          <AddTaskButton
            taskTypes={enabledTaskTypes}
            members={members}
            users={users}
            currentYear={Number(today.slice(0, 4))}
          />
        </div>
        {enabledTaskTypes.length === 0 && (
          <Alert>
            <AlertTitle>{t("noTypesTitle")}</AlertTitle>
            <AlertDescription>
              {t("noTypesDescription")}
            </AlertDescription>
          </Alert>
        )}

        <QuorumScripts tasks={activeTasks} today={today} />

        <TasksList
          initialTaskId={initialTaskId}
          tasks={activeTasks}
          users={users}
          members={members}
          taskTypes={taskTypes}
          grouped={grouped}
          pastTasks={pastTasks}
          today={today}
          currentUserId={currentUserId}
          filter={filter}
        />
      </div>
    </TaskLanguage>
  );
}
