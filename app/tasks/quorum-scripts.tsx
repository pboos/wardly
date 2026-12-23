"use client";

import { IconBook } from "@tabler/icons-react";
import { useContext } from "react";
import { TaskLanguage } from "./task-language";
import { SundayScriptParagraph } from "@/app/meetings/sunday/sunday-script-paragraph";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { buildQuorumScripts } from "@/lib/tasks/quorum-scripts";
import type { Task } from "@/lib/tasks/types";

export function QuorumScripts({ tasks, today }: { tasks: Task[]; today: string }) {
  const language = useContext(TaskLanguage);
  const groups = buildQuorumScripts(tasks, today, language);
  if (!groups.length) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {groups.map(({ label, count, paragraphs }) => (
        <Dialog key={label}>
          <DialogTrigger asChild>
            <Button variant="outline" className="h-auto min-h-11 whitespace-normal">
              <IconBook data-icon="inline-start" />
              {label} sustaining script ({count})
            </Button>
          </DialogTrigger>
          <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
            <DialogHeader>
              <DialogTitle>{label}</DialogTitle>
              <DialogDescription>After the vote, update each calling in Tasks.</DialogDescription>
            </DialogHeader>
            <div lang={language} className="flex min-w-0 flex-col gap-4">
              {paragraphs.map((paragraph, index) => (
                <SundayScriptParagraph key={index} paragraph={paragraph} />
              ))}
            </div>
          </DialogContent>
        </Dialog>
      ))}
    </div>
  );
}
