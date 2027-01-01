import { eligible, positionKey } from "@/lib/callings/catalog";
import type { PlanCommand, PlanStep } from "@/lib/callings/types";
import type { BoardView, Row } from "./board-view";

export type DragSource =
  { type: "member"; memberId: string } | { type: "row"; row: Row };
export type DropTarget = { type: "row"; row: Row } | { type: "pool" };

export const poolDropId = "callings-member-pool";

/** Rows holding a person can be dragged; the bishop's mirrored priests row cannot. */
export function draggableRow(row: Row) {
  return !row.mirrored && !!row.memberId;
}

/** Only unchanged seats accept a person; proposed changes are reset first. */
function droppableRow(row: Row) {
  return !row.mirrored && !row.change;
}

function draggedMember(source: DragSource) {
  if (source.type === "member") return source.memberId;
  return source.row.change?.kind === "release" ? null : source.row.memberId;
}

export function acceptsDrop(
  data: BoardView,
  today: string,
  source: DragSource,
  target: DropTarget,
) {
  if (target.type === "pool")
    return source.type === "row" && draggableRow(source.row);
  const { row } = target;
  const memberId = draggedMember(source);
  const member = memberId ? data.members.get(memberId) : undefined;
  if (
    !member ||
    member.moved ||
    !droppableRow(row) ||
    row.memberId === member.id
  )
    return false;
  const key = positionKey(row.position);
  if (
    data.serving
      .get(member.id)
      ?.some((position) => positionKey(position) === key)
  )
    return false;
  return eligible(row.position, member, today, data.schoolPresident);
}

/**
 * Maps a drop to one plan command. Dropping on a calling plans a call that replaces its holder;
 * moving a row also withdraws the person from the source unless `copy` (Ctrl/Alt) is held.
 * Dropping a row on the member list resets its proposed change or plans the holder's release.
 */
export function dropCommand(
  data: BoardView,
  today: string,
  variantId: string,
  source: DragSource,
  target: DropTarget,
  copy: boolean,
): PlanCommand | null {
  if (!acceptsDrop(data, today, source, target)) return null;
  if (target.type === "pool") {
    if (source.type !== "row" || !source.row.memberId) return null;
    const { change, position, memberId } = source.row;
    if (change) return { action: "reset", changeId: change.id };
    return { action: "plan", kind: "release", variantId, position, memberId };
  }
  const call: PlanStep = {
    action: "plan",
    kind: "call",
    variantId,
    position: target.row.position,
    memberId: draggedMember(source) as string,
    replaceId: target.row.memberId ?? undefined,
  };
  if (source.type === "member" || copy) return call;
  const { change, position, memberId } = source.row;
  const withdraw: PlanStep = change
    ? { action: "reset", changeId: change.id }
    : {
        action: "plan",
        kind: "release",
        variantId,
        position,
        memberId: memberId as string,
      };
  return { action: "batch", steps: [withdraw, call] };
}
