import type { DigestTask } from "./reminder-email";

const GROUPS = [
  {
    key: "temple",
    types: [
      "temple_recommend",
      "temple_recommend_limited",
      "temple_endowment_living",
      "temple_sealing_living",
    ],
  },
  {
    key: "priesthood",
    types: ["priesthood_aaronic", "priesthood_aaronic_adult", "priesthood_melchizedek"],
  },
  { key: "callings", types: ["calling", "calling_release"] },
  {
    key: "interviews",
    types: [
      "youth_interview",
      "check_in",
      "patriarchal_blessing_recommend",
      "missionary_recommendation",
    ],
  },
  {
    key: "children",
    types: ["child_baptism", "child_naming_blessing"],
  },
  { key: "other", types: [] },
] as const satisfies readonly { key: string; types: readonly string[] }[];

export type DigestGroupKey = (typeof GROUPS)[number]["key"];

export function digestProgress(task: DigestTask): number {
  return Number.isFinite(task.progress)
    ? Math.max(0, Math.min(1, task.progress ?? 0))
    : 0;
}

/** Groups carry stable keys; renderers translate them. Stable ties retain the service's newest-created-first input order. */
export function groupDigestTasks(tasks: DigestTask[]) {
  const grouped = GROUPS.map((group) => ({
    ...group,
    types: group.types as readonly string[],
    tasks: [] as DigestTask[],
  }));
  for (const task of tasks) {
    const group =
      grouped.find((group) => group.types.includes(task.typeKey ?? "")) ??
      grouped[grouped.length - 1];
    group.tasks.push(task);
  }
  return grouped
    .filter((group) => group.tasks.length)
    .map((group) => ({
      key: group.key,
      tasks: group.tasks.sort(
        (a, b) =>
          digestProgress(b) - digestProgress(a) || a.type.localeCompare(b.type),
      ),
    }));
}
