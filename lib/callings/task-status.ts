import { taskStateLabel, type Translator } from "@/lib/tasks/labels";
import type { Change } from "./types";

/** Display status of a linked calling task. Pass a root translator. */
export function callingTaskStatus(task: NonNullable<Change["task"]>, t: Translator): string {
  return task.labelType ? taskStateLabel(task.labelType, task.state, t) : task.status;
}
