import { callingSustainParagraphs } from "../sunday-meetings/calling-script";
import { leadingCopy, type ScriptSpan } from "../sunday-meetings/leading-copy.ts";
import { isTaskHidden } from "./dates";
import { callingAudience, quorums } from "./details";
import type { Task } from "./types";

export function buildQuorumScripts(tasks: readonly Task[], today: string, language: "en" | "de") {
  const { copy } = leadingCopy(language);
  const groups = new Map<string, ScriptSpan[][]>();
  for (const task of tasks) {
    const { details } = task;
    if (task.state !== "sustain" || isTaskHidden(task, today) || details?.kind !== "calling" ||
        callingAudience(details) !== "quorum") continue;
    const label = quorums.find(q => q.value === details.quorum)?.label ?? "Elders quorum";
    const name = [task.member_first_name, task.member_last_name].filter(Boolean).join(" ");
    if (!name) continue;
    const rows = groups.get(label) ?? [];
    rows.push([
      { kind: "name", text: name }, { kind: "text", text: ": " },
      task.title ? { kind: "text", text: task.title } : { kind: "missing", text: copy.missingDetail },
    ]);
    groups.set(label, rows);
  }
  return Array.from(groups, ([label, rows]) => ({
    label,
    count: rows.length,
    paragraphs: callingSustainParagraphs(copy, rows),
  }));
}
