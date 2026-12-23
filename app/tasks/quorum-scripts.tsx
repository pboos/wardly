"use client";

import { IconBook } from "@tabler/icons-react";
import { useContext } from "react";
import { TaskLanguage } from "./task-language";
import { SundayScriptParagraph } from "@/app/meetings/sunday/sunday-script-paragraph";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { callingSustainParagraphs } from "@/lib/sunday-meetings/calling-script";
import { leadingCopy, type ScriptSpan } from "@/lib/sunday-meetings/leading-copy";
import { callingAudience, quorums } from "@/lib/tasks/details";
import type { Task } from "@/lib/tasks/types";

export function QuorumScripts({ tasks }: { tasks: Task[] }) {
  const language = useContext(TaskLanguage);
  const groups = new Map<string, ScriptSpan[][]>();
  for (const task of tasks) {
    const { details } = task;
    if (task.state !== "sustain" || details?.kind !== "calling" ||
        callingAudience(details) !== "quorum") continue;
    const label = quorums.find(q => q.value === details.quorum)?.label ?? "Elders quorum";
    const name = [task.member_first_name, task.member_last_name].filter(Boolean).join(" ");
    if (!name || !task.title) continue;
    const rows = groups.get(label) ?? [];
    rows.push([{ kind: "name", text: name }, { kind: "text", text: `: ${task.title}` }]);
    groups.set(label, rows);
  }
  if (!groups.size) return null;
  const { copy } = leadingCopy(language);
  return (
    <div className="flex flex-wrap gap-2">
      {Array.from(groups, ([label, rows]) => (
        <Dialog key={label}>
          <DialogTrigger asChild>
            <Button variant="outline" className="h-auto min-h-11 whitespace-normal">
              <IconBook data-icon="inline-start" />
              {label} sustaining script ({rows.length})
            </Button>
          </DialogTrigger>
          <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
            <DialogHeader>
              <DialogTitle>{label}</DialogTitle>
              <DialogDescription>After the vote, update each calling in Tasks.</DialogDescription>
            </DialogHeader>
            <div lang={language} className="flex min-w-0 flex-col gap-4">
              {callingSustainParagraphs(copy, rows).map((paragraph, index) => (
                <SundayScriptParagraph key={index} paragraph={paragraph} />
              ))}
            </div>
          </DialogContent>
        </Dialog>
      ))}
    </div>
  );
}
