"use client";

import { IconChevronRight } from "@tabler/icons-react";
import { useId, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export function TaskListFooter({ hiddenCount, pastCount, hiddenContent, pastContent }: {
  hiddenCount: number;
  pastCount: number;
  hiddenContent: ReactNode;
  pastContent: ReactNode;
}) {
  const [hiddenOpen, setHiddenOpen] = useState(false);
  const [pastOpen, setPastOpen] = useState(false);
  const hiddenId = useId();
  const pastId = useId();
  if (!hiddenCount && !pastCount) return null;
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        {hiddenCount > 0 && (
          <Button variant="ghost" size="sm" aria-expanded={hiddenOpen} aria-controls={hiddenId} onClick={() => setHiddenOpen(!hiddenOpen)}>
            <IconChevronRight data-icon="inline-start" className={cn("transition-transform", hiddenOpen && "rotate-90")} />
            Hidden <Badge variant="secondary">{hiddenCount}</Badge>
          </Button>
        )}
        {pastCount > 0 && (
          <Button variant="ghost" size="sm" aria-expanded={pastOpen} aria-controls={pastId} onClick={() => setPastOpen(!pastOpen)}>
            <IconChevronRight data-icon="inline-start" className={cn("transition-transform", pastOpen && "rotate-90")} />
            Past tasks <Badge variant="secondary">{pastCount}</Badge>
          </Button>
        )}
      </div>
      {hiddenCount > 0 && (
        <section id={hiddenId} hidden={!hiddenOpen} aria-label="Hidden tasks">
          <h2 className="mb-2 text-sm font-medium">Hidden</h2>
          {hiddenOpen && <div className="overflow-hidden rounded-lg border">{hiddenContent}</div>}
        </section>
      )}
      {pastCount > 0 && (
        <section id={pastId} hidden={!pastOpen} aria-label="Past tasks">
          <h2 className="mb-2 text-sm font-medium">Past tasks</h2>
          {pastOpen && <div className="overflow-hidden rounded-lg border">{pastContent}</div>}
        </section>
      )}
    </div>
  );
}
