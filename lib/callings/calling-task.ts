import type { Prisma } from "@/generated/prisma/client";
import { youthGroups, type CallingDetails } from "@/lib/tasks/calling-details";
import { suggestedCallingTitle } from "@/lib/tasks/calling-title";
import { parseTaskDetails } from "@/lib/tasks/details";
import { positionKey, positionLabel, singleton } from "./catalog";
import { loadBoardSnapshot } from "./load";
import { applyChange, status } from "./projection";
import { reconcileReleases } from "./reconcile";
import type { Change, Position } from "./types";

export class CallingConflict extends Error {}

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

type CompletedTask = {
  id: string;
  ward_id: string;
  type: string;
  member_id: string | null;
  title: string | null;
  details: string | null;
};

function matchesPlan(task: CompletedTask, change: Change) {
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

export async function completeCalling(tx: Prisma.TransactionClient, task: CompletedTask) {
  const wardId = task.ward_id;
  const link = await tx.calling_change.findFirst({
    where: { ward_id: wardId, task_id: task.id },
    select: { id: true, variant_id: true },
  });
  if (!link) return;
  const { board, current } = await loadBoardSnapshot(tx, wardId);
  const variant = board.variants.find((v) => v.id === link.variant_id);
  const change = variant?.changes.find((c) => c.id === link.id);
  if (!variant || !change || !matchesPlan(task, change))
    throw new CallingConflict("The task no longer matches the plan. Check the member and calling in Callings.");

  const state = status(board, variant, change);
  if (state === "conflict")
    throw new CallingConflict("The roster has changed. Review the conflict in Callings before completing this task.");

  if (state === "pending") {
    const { position, kind } = change;
    const key = positionKey(position);
    const same = (row: { position: Position }) => positionKey(row.position) === key;
    if (kind === "call" && singleton(position) && board.current.some((row) => same(row) && row.memberId))
      throw new CallingConflict("Complete the current holder’s release before completing this calling.");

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
      throw new CallingConflict("Review the release in Callings before completing this task.");
    }
    await reconcileReleases(tx, wardId, board, rows);
  }
  await tx.calling_change.delete({ where: { id: change.id, ward_id: wardId } });
  await tx.ward.update({ where: { id: wardId }, data: { callings_revision: { increment: 1 } } });
}
