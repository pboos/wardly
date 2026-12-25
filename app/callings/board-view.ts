import { eligible, positionKey, positionLabel, presets } from "@/lib/callings/catalog";
import { effective, status, schoolPresidentGender } from "@/lib/callings/projection";
import type { Assignment, Board, Change, Member, Position, Status, Variant } from "@/lib/callings/types";
import { memberBirthYear } from "@/lib/tasks/details";
import { callingRole, organisations, quorums, youthGroups } from "@/lib/tasks/calling-details";

export type Row = Assignment & { change?: Change; state?: Status; mirrored?: boolean };
export type Panel =
  | { view: "members"; assignment?: Assignment }
  | { view: "add"; organisation?: string }
  | { view: "review" }
  | { view: "delete" }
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

export function shortTitle(position: Position) {
  const role = callingRole({ kind: "calling", ...position });
  return position.title || role?.shortLabel || role?.label || positionLabel(position);
}

export function sectionKey({ quorum, group }: Position) {
  if (quorum) return "quorum:" + quorum;
  if (group) return "group:" + group;
  return "main";
}

export function sections(positions: Position[]) {
  const distinct = new Map(positions.map((p) => [sectionKey(p), p]));
  return Array.from(distinct, ([value, { group, quorum, organisation }]) => {
    const label = quorums.find((q) => q.value === quorum)?.label ?? group ?? "";
    const ages = youthGroups.find(
      (g) => g.quorum === quorum || (organisation === "young_women" && g.name === group),
    );
    return {
      value,
      label,
      placement: quorum ? { quorum } : group ? { group } : {},
      age: ages && `${ages.min}–${ages.max}y`,
      order: !label ? Infinity : ages?.min ?? 0,
    };
  }).sort((a, b) => b.order - a.order);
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

  return {
    members,
    serving,
    changes,
    assigned,
    cards: organisationCards(rows),
    schoolPresident: schoolPresidentGender(board.members, assigned),
  };
}
export type BoardView = ReturnType<typeof boardView>;

export function memberGroups(data: BoardView, today: string, search: string, position?: Position) {
  const year = Number(today.slice(0, 4));
  const query = search.trim().toLowerCase();
  const key = position && positionKey(position);
  const unavailable = new Set(
    data.changes
      .filter(({ change }) => key === positionKey(change.position))
      .map(({ change }) => change.memberId),
  );
  type Candidate = { member: Member; age: number | null };
  const available: Candidate[] = [];
  const serving: Candidate[] = [];
  const hidden: Candidate[] = [];

  for (const member of data.members.values()) {
    if (member.moved || unavailable.has(member.id)) continue;
    const birthYear = memberBirthYear(member.birth);
    const age = birthYear === null ? null : year - birthYear;
    if (age !== null && age < 12) continue;
    if (
      query &&
      !fullName(member).toLowerCase().includes(query) &&
      !`${member.last} ${member.first}`.toLowerCase().includes(query)
    )
      continue;
    const roles = data.serving.get(member.id);
    if (
      position &&
      (!eligible(position, member, today, data.schoolPresident) ||
        roles?.some((role) => positionKey(role) === key))
    )
      continue;
    const group = member.excluded.length ? hidden : roles?.length ? serving : available;
    group.push({ member, age });
  }
  const groups = [
    { id: "available", label: "Without a calling", members: available },
    { id: "serving", label: "Already serving", members: serving },
    { id: "hidden", label: "Hidden", members: hidden },
  ] as const;
  for (const { members } of groups) {
    members.sort(
      ({ member: a }, { member: b }) => a.last.localeCompare(b.last) || a.first.localeCompare(b.first),
    );
  }
  return groups.filter(({ members }) => members.length);
}

export function changeCards(changes: BoardView["changes"]) {
  return organisationCards(
    changes.map(({ change, state }) => ({
      position: change.position,
      memberId: change.memberId,
      sustained: null,
      change,
      state,
    })),
  );
}

function organisationCards(rows: Row[]) {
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
  return organisations.flatMap(({ value, label, color }) => {
    const org = rows.filter(({ position }) => position.organisation === value);
    if (!org.length) return [];
    const groups = sections(org.map((row) => row.position)).map((section) => ({
      ...section,
      rows: org.filter((row) => sectionKey(row.position) === section.value),
    }));
    return [{ label, color, organisation: value, groups }];
  });
}
