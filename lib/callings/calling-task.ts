import type { Prisma } from "@/generated/prisma/client";
import { youthGroups, type CallingDetails } from "@/lib/tasks/calling-details";
import { suggestedCallingTitle } from "@/lib/tasks/calling-title";
import { parseTaskDetails } from "@/lib/tasks/details";
import { positionKey, positionLabel, singleton } from "./catalog";
import { loadBoardSnapshot } from "./load";
import { applyChange, status } from "./projection";
import { reconcileReleases } from "./reconcile";
import { standaloneChange, type CallingTask } from "./standalone";
import type { Change, Position } from "./types";

/** Calling roster conflict. `key` selects the translated message under `tasks.errors`. */
export class CallingConflict extends Error {
  readonly key: "planChanged" | "rosterChanged" | "releaseFirst" | "reviewRelease";

  constructor(key: "planChanged" | "rosterChanged" | "releaseFirst" | "reviewRelease", message: string) {
    super(message);
    this.key = key;
  }
}

/** Notice key under `tasks.errors` for a completed task that left the callings unchanged. */
export const CALLINGS_UNCHANGED_NOTICE = "callingsUnchanged" as const;

export function taskFields(p: Position, language: "en" | "de") {
  const details: CallingDetails = {
    kind: "calling",
    organisation: p.organisation,
    role: p.role,
    quorum: p.quorum,
  };
  if (p.organisation === "young_women" && youthGroups.some((g) => g.name === p.group)) details.ageGroup = p.group;
  const label = suggestedCallingTitle(details, language);
  const title = label && p.group && !details.ageGroup ? `${label} (${p.group})` : label || positionLabel(p);
  return { details, title };
}

function matchesPlan(task: CallingTask, change: Change) {
  const { position } = change;
  const actual = parseTaskDetails(task.type, task.details);
  const expected = taskFields(position, "en");
  if (
    task.member_id !== change.memberId ||
    task.type !== (change.kind === "call" ? "calling" : "calling_release") ||
    actual?.kind !== "calling" ||
    actual.organisation !== position.organisation ||
    actual.role !== position.role ||
    actual.quorum !== position.quorum ||
    actual.ageGroup !== expected.details.ageGroup
  ) return false;
  // Custom titles and nonstandard groups are only represented in the task title.
  if (position.title || (position.group && !actual.ageGroup))
    return task.title === expected.title || task.title === taskFields(position, "de").title;
  return true;
}

export async function completeCalling(tx: Prisma.TransactionClient, task: CallingTask) {
  const wardId = task.ward_id;
  const { board, current } = await loadBoardSnapshot(tx, wardId);
  const variant = board.variants.find((v) => v.changes.some((c) => c.task?.id === task.id));
  const linked = variant?.changes.find((c) => c.task?.id === task.id);
  if (linked && !matchesPlan(task, linked))
    throw new CallingConflict("planChanged", "The task no longer matches the plan. Check the member and calling in Callings.");

  const change = linked ?? standaloneChange(board, task);
  if (!change) {
    return { notice: CALLINGS_UNCHANGED_NOTICE };
  }
  const key = positionKey(change.position);
  const holders = board.current.filter((row) => row.memberId && positionKey(row.position) === key);
  const alreadyHeld = holders.some((row) => row.memberId === change.memberId);
  const state = linked && variant ? status(board, variant, linked)
    : change.kind === "call" && alreadyHeld ? "fulfilled" : "pending";
  if (state === "conflict")
    throw new CallingConflict("rosterChanged", "The roster has changed. Review the conflict in Callings before completing this task.");

  if (state === "pending") {
    const { position, kind } = change;
    if (kind === "call" && singleton(position) && holders.length)
      throw new CallingConflict("releaseFirst", "Complete the current holder’s release before completing this calling.");

    const meeting = kind === "call" && await tx.sunday_meeting_item.findFirst({
      where: { task_id: task.id, type: "sustain", sunday_meeting: { ward_id: wardId, date: { lte: board.today } } },
      select: { sunday_meeting: { select: { date: true } } },
    });
    const sustained = meeting ? meeting.sunday_meeting.date : null;
    const rows = [...board.current];
    const index = applyChange(rows, change, sustained);
    const seat = current[index];
    const data = { member_id: rows[index].memberId, sustained };
    if (seat) {
      await tx.current_calling.update({
        where: { id: seat.id, ward_id: wardId },
        data: { ...data, updated_at: new Date() },
      });
    } else if (kind === "call") {
      await tx.current_calling.create({ data: { ward_id: wardId, position: JSON.stringify(position), ...data } });
    } else {
      throw new CallingConflict("reviewRelease", "Review the release in Callings before completing this task.");
    }
    await reconcileReleases(tx, wardId, board, rows);
  }
  if (linked) await tx.calling_change.delete({ where: { id: linked.id, ward_id: wardId } });
  await tx.task.update({ where: { id: task.id, ward_id: wardId }, data: { calling_roster_handled: true } });
  if (!linked && state === "fulfilled") return;
  await tx.ward.update({ where: { id: wardId }, data: { callings_revision: { increment: 1 } } });
}
