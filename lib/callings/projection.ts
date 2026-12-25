import { eligible, positionKey, singleton } from "./catalog";
import type { Assignment, Board, Change, Member, Status, Variant } from "./types";

export function withRoster(board: Board, current: Assignment[]): Board {
  const variants = board.variants.map((variant) => ({
    ...variant,
    changes: variant.changes.map((change) => {
      if (change.kind !== "release") return change;
      const key = positionKey(change.position);
      const same = (row: Assignment) => row.memberId && positionKey(row.position) === key;
      const before = new Set(board.current.filter(same).map((row) => row.memberId));
      const after = current.filter(same).map((row) => row.memberId);
      const expected = variant.changes.filter((c) => c.kind === "call" && positionKey(c.position) === key);
      const unexpected = after.some((id) => !before.has(id) && !expected.some((c) => c.memberId === id));
      const replaced =
        !after.includes(change.memberId) &&
        after.length > 0 &&
        (before.has(change.memberId)
          ? unexpected
          : change.replaced && !expected.some((c) => after.includes(c.memberId)));
      return { ...change, replaced };
    }),
  }));
  return { ...board, current, variants };
}

export function schoolPresidentGender(members: Member[], rows: Assignment[]) {
  const president = rows.find(
    (row) => row.position.organisation === "sunday_school" && row.position.role === "president",
  );
  return members.find((member) => member.id === president?.memberId)?.gender;
}

function baseStatus(board: Board, variant: Variant, change: Change): Status {
  const { position, memberId } = change;
  const key = positionKey(position);
  const holders = board.current.filter((row) => row.memberId && positionKey(row.position) === key);
  const held = holders.filter((row) => row.memberId === memberId);
  if (held.length > 1) return "conflict";
  if (change.kind === "release") {
    if (held.length) return "pending";
    return change.replaced ? "conflict" : "fulfilled";
  }
  if (held.length) return "fulfilled";
  if (
    singleton(position) &&
    variant.changes.some((c) => c.kind === "call" && c.id !== change.id && positionKey(c.position) === key)
  )
    return "conflict";
  const member = board.members.find((m) => m.id === memberId);
  if (!member || !eligible(position, member, variant.year + "-01-01")) return "conflict";
  if (
    singleton(position) &&
    holders.some(
      (h) =>
        !variant.changes.some(
          (c) => c.kind === "release" && c.memberId === h.memberId && positionKey(c.position) === key,
        ),
    )
  )
    return "conflict";
  return "pending";
}

export function status(board: Board, variant: Variant, change: Change): Status {
  const state = baseStatus(board, variant, change);
  const p = change.position;
  if (
    state !== "pending" ||
    change.kind === "release" ||
    p.organisation !== "sunday_school" ||
    !["first_counselor", "second_counselor", "secretary"].includes(p.role ?? "")
  )
    return state;
  const leadership = variant.changes.filter(
    (c) =>
      c.position.organisation === "sunday_school" &&
      c.position.role === "president" &&
      baseStatus(board, variant, c) === "pending",
  );
  const president = leadership.find((c) => c.kind === "call");
  const gender = leadership.length
    ? board.members.find((m) => m.id === president?.memberId)?.gender
    : schoolPresidentGender(board.members, board.current);
  return !gender || board.members.find((m) => m.id === change.memberId)?.gender === gender ? state : "conflict";
}

export function applyChange(rows: Assignment[], change: Pick<Change, "position" | "kind" | "memberId">, sustained: string | null = null) {
  const { position, kind, memberId } = change;
  const key = positionKey(position);
  const index = rows.findIndex(
    (row) => row.memberId === (kind === "release" ? memberId : null) && positionKey(row.position) === key,
  );
  const row = { position, memberId: kind === "release" ? null : memberId, sustained };
  if (index < 0) return rows.push(row) - 1;
  rows[index] = row;
  return index;
}

export function effective(board: Board, variant: Variant | null): Assignment[] {
  if (!variant) return board.current;
  const result = [...board.current];
  const pending = variant.changes.filter((change) => status(board, variant, change) === "pending");
  for (const kind of ["release", "call"] as const) {
    for (const change of pending) {
      if (change.kind === kind) applyChange(result, change);
    }
  }
  return result;
}
