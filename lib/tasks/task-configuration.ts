import type { TaskTypeConfiguration } from "./types";

/** Merge only the edited settings. Keep unrelated keys and inherited defaults intact. */
export function patchTaskConfiguration(json: string | undefined, patch: Partial<TaskTypeConfiguration>) {
  const stored: unknown = JSON.parse(json ?? "{}");
  if (!stored || typeof stored !== "object" || Array.isArray(stored)) {
    throw new Error("Invalid task type configuration.");
  }
  return JSON.stringify({ ...stored, ...patch });
}
