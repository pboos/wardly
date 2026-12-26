import { callingRole, type CallingDetails } from "@/lib/tasks/calling-details";
import { suggestedCallingTitle } from "@/lib/tasks/calling-title";
import { parseTaskDetails } from "@/lib/tasks/details";
import { derivedAaronicPosition, normalized, positionFor, positionKey, positionLabel } from "./catalog";
import type { Board, Change, Position } from "./types";

export type CallingTask = {
  id: string;
  ward_id: string;
  type: string;
  member_id: string | null;
  title: string | null;
  details: string | null;
};

function matchesTitle(p: Position, title: string) {
  if (!title) return false;
  const details = { kind: "calling" as const, ...p };
  const labels = [positionLabel(p), p.title, callingRole(details)?.shortLabel];
  for (const language of ["en", "de"] as const) {
    const label = suggestedCallingTitle(details, language);
    if (label) {
      labels.push(label);
      if (p.group) labels.push(`${label} (${p.group})`);
    }
  }
  return labels.some((label) => normalized(label) === title);
}

function newPosition(selection: CallingDetails, title: string | null): Position | null {
  const { organisation, role, quorum, ageGroup } = selection;
  let position: Position;
  if (role) {
    position = { organisation, role };
  } else {
    if (!title?.trim() || title.length > 240) return null;
    const parsed = positionFor({ organisation, title, group: "", name: null, sustained: null });
    if (!parsed || (!parsed.title && !parsed.role)) return null;
    if (parsed.quorum && quorum && parsed.quorum !== quorum) return null;
    if (parsed.group && ageGroup && parsed.group !== ageGroup) return null;
    position = parsed;
  }
  if (quorum) position.quorum = quorum;
  if (ageGroup) position.group = ageGroup;
  if (derivedAaronicPosition(position)) return null;
  if (position.role && !callingRole({ kind: "calling", ...position })) return null;
  return position;
}

export function standaloneChange(
  board: Board,
  task: CallingTask,
): Pick<Change, "position" | "memberId" | "kind"> | null {
  const memberId = task.member_id;
  if (!memberId || !board.members.some((m) => m.id === memberId && !m.moved)) return null;
  const kind = task.type === "calling_release" ? "release" : "call";
  const details = parseTaskDetails(task.type, task.details);
  if (task.details && details?.kind !== "calling") return null;
  const selection = details?.kind === "calling" ? details : null;
  const title = normalized(task.title ?? "");
  const candidates = board.current.filter(({ position: p, memberId: holder }) => {
    if (kind === "release" && memberId !== holder) return false;
    if (!selection) return matchesTitle(p, title);
    if (p.organisation !== selection.organisation || p.quorum !== selection.quorum) return false;
    if (selection.ageGroup && selection.ageGroup !== p.group) return false;
    return selection.role ? selection.role === p.role : matchesTitle(p, title);
  });
  // Distinct groups matter even when the same role has several interchangeable seats.
  const positions = new Map(candidates.map(({ position }) => [positionKey(position), position]));
  let choices = [...positions.values()];
  if (choices.length > 1 && title) choices = choices.filter((p) => matchesTitle(p, title));
  if (positions.size && choices.length !== 1) return null;

  const position = choices[0] ?? (kind === "call" && selection ? newPosition(selection, task.title) : null);
  if (!position) return null;
  const role = callingRole({ kind: "calling", ...position });
  if (kind === "call" && role?.audience === "age_group" && !selection?.ageGroup) return null;
  if (position.group && !selection?.ageGroup && title && !matchesTitle(position, title)) return null;
  if (kind === "release") {
    const key = positionKey(position);
    if (candidates.filter((r) => positionKey(r.position) === key).length !== 1) return null;
  }
  return { position, memberId, kind };
}
