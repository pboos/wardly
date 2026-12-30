"use client";

import { IconChevronRight, IconStarFilled } from "@tabler/icons-react";
import { useId, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { TaskTypeIcon } from "./task-type-icon";

import type { TaskGroup } from "@/lib/tasks/grouping";

export function TaskGroupSection({ group, children }: { group: TaskGroup; children: ReactNode }) {
  const t = useTranslations("tasks.groups");
  const [open, setOpen] = useState(true);
  const contentId = useId();
  return (
    <section className="min-w-0 self-start overflow-hidden rounded-lg border border-border">
      <h3>
        <Button variant="ghost" className="w-full justify-start rounded-none bg-muted/50" aria-expanded={open} aria-controls={contentId} onClick={() => setOpen(!open)}>
          {group.starred ? <IconStarFilled aria-hidden="true" /> : <TaskTypeIcon type={group.key} />}
          <span className="min-w-0 truncate">{group.starred ? t("starred") : group.name}</span>
          <Badge variant="secondary">{group.tasks.length}</Badge>
          <IconChevronRight data-icon="inline-end" className={cn("ml-auto transition-transform", open && "rotate-90")} />
        </Button>
      </h3>
      <div id={contentId} hidden={!open}>{open && children}</div>
    </section>
  );
}
