import { positionKey, positionLabel, presets } from "@/lib/callings/catalog";
import { effective, status, schoolPresidentGender } from "@/lib/callings/projection";
import type { Assignment, Board, Change, Member, Position, Variant } from "@/lib/callings/types";
import { organisations, quorums } from "@/lib/tasks/calling-details";

export type Row = Assignment & { change?: Change; mirrored?: boolean };
export type Panel =
  | { view: "members"; assignment?: Assignment }
  | { view: "add"; organisation?: string }
  | { view: "review" }
  | { view: "edit"; id: string; fromReview?: boolean };

export function fullName(member?: Member) {
  return member ? `${member.first} ${member.last}`.trim() : "Unknown member";
}

export function tenure(start: string, today: string) {
  const [year, month, day] = start.split("-").map(Number);
  const [now, current, date] = today.split("-").map(Number);
  const months = Math.max(0, (now - year) * 12 + current - month - Number(date < day));
  return {
    color: months < 24 ? "green" : months < 60 ? "amber" : "rose",
    text: months < 12 ? `${months}m` : `${Math.floor(months / 12)}y ${months % 12}m`,
  };
}

export function organisationLabel(key: string) {
  return organisations.find(({ value }) => value === key)?.label ?? key;
}

function groupLabel(position: Position) {
  const quorum = quorums.find(({ value }) => value === position.quorum);
  return position.group ?? quorum?.label ?? "";
}

export function boardView(board: Board, variant: Variant | null) {
  const members = new Map(board.members.map((member) => [member.id, member]));
  const serving = new Map<string, Position[]>();
  const changes =
    variant?.changes.map((change) => ({
      change,
      state: status(board, variant, change),
    })) ?? [];
  const active = changes.filter(({ state }) => state === "pending").map(({ change }) => change);
  const assigned = effective(board, variant);
  const rows: Row[] = [];
  for (const seat of assigned) {
    if (seat.memberId) {
      const positions = serving.get(seat.memberId) ?? [];
      positions.push(seat.position);
      serving.set(seat.memberId, positions);
    }
    const change = active.find(
      (item) =>
        item.kind === "call" &&
        item.memberId === seat.memberId &&
        positionKey(item.position) === positionKey(seat.position),
    );
    rows.push({ ...seat, change });
  }
  for (const change of active) {
    if (change.kind !== "release") continue;
    const seat = board.current.find(
      (item) => item.memberId === change.memberId && positionKey(item.position) === positionKey(change.position),
    );
    if (seat) rows.push({ ...seat, change });
  }

  const bishop = rows.find((row) => row.position.role === "bishop" && row.change?.kind !== "release");
  if (bishop || rows.some(({ position }) => position.quorum === "priests")) {
    rows.push({
      memberId: bishop?.memberId ?? null,
      sustained: bishop?.sustained ?? null,
      position: { organisation: "aaronic_priesthood_quorums", quorum: "priests", title: "President (bishop)" },
      mirrored: true,
      change: bishop?.change,
    });
  }

  const order = presets();
  const rank = (row: Row) => {
    if (row.mirrored) return -1;
    const index = order.findIndex(
      (item) =>
        item.organisation === row.position.organisation &&
        item.role === row.position.role &&
        item.quorum === row.position.quorum,
    );
    return index === -1 ? order.length : index;
  };
  rows.sort(
    (a, b) =>
      rank(a) - rank(b) ||
      positionLabel(a.position).localeCompare(positionLabel(b.position), "en") ||
      Number(b.change?.kind === "release") - Number(a.change?.kind === "release"),
  );
  const cards = organisations.flatMap(({ value, label }) => {
    const org = rows.filter(({ position }) => position.organisation === value);
    const groups = Array.from(new Set(org.map((row) => groupLabel(row.position))));
    if (value === "aaronic_priesthood_quorums") {
      groups.sort((a, b) => Number(!a) - Number(!b));
    } else {
      groups.sort((a, b) => Number(!!a) - Number(!!b));
    }
    return groups.map((group) => ({
      label: group ? `${label} · ${group}` : label,
      organisation: value,
      rows: org.filter((row) => groupLabel(row.position) === group),
    }));
  });
  return {
    members,
    serving,
    changes,
    assigned,
    cards,
    schoolPresident: schoolPresidentGender(board.members, assigned),
  };
}
export type BoardView = ReturnType<typeof boardView>;
