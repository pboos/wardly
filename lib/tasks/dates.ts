import { addDays, addMonths, parseLocalDate } from "@/lib/sunday-meetings/calendar";
import type { Task } from "./types";

/** Invalid task date input. `code` lets the UI show a translated message. */
export class TaskDateError extends Error {
  readonly code: "notDate" | "invalidDate" | "positiveAmount";

  constructor(code: "notDate" | "invalidDate" | "positiveAmount", message: string) {
    super(message);
    this.code = code;
    this.name = "TaskDateError";
  }
}

export function parseTaskDate(value: unknown, label: string): string | null {
  if (value === null || value === "") return null;
  if (typeof value !== "string") throw new TaskDateError("notDate", `${label} must be a date.`);
  try {
    parseLocalDate(value);
  } catch {
    throw new TaskDateError("invalidDate", `${label} must be a valid date in YYYY-MM-DD format.`);
  }
  return value;
}

export function resolveHideUntil(value: string, today: string): string | null {
  const input = value.trim();
  if (!input) return null;
  const relative = /^(\d+)([dwm])$/i.exec(input);
  if (!relative) return parseTaskDate(input, "Hide until");
  const amount = Number(relative[1]);
  if (!Number.isSafeInteger(amount) || amount < 1) {
    throw new TaskDateError("positiveAmount", "Use a positive number of days, weeks, or months, such as 5d, 2w, or 1m.");
  }
  const unit = relative[2].toLowerCase();
  const date = unit === "m"
    ? addMonths(today, amount)
    : addDays(today, amount * (unit === "w" ? 7 : 1));
  return parseTaskDate(date, "Hide until");
}

export function isTaskHidden(task: Pick<Task, "completed_at" | "hide_until_date">, today: string): boolean {
  return task.completed_at === null && task.hide_until_date !== null && task.hide_until_date > today;
}

export function isTaskOverdue(task: Pick<Task, "completed_at" | "due_date">, today: string): boolean {
  return task.completed_at === null && task.due_date !== null && task.due_date < today;
}
