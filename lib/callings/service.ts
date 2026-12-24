import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { createWardTask } from "@/lib/tasks/create";
import {
  callingRole,
  organisations,
  quorums,
  youthGroups,
  type CallingDetails,
} from "@/lib/tasks/calling-details";
import { suggestedCallingTitle } from "@/lib/tasks/calling-title";
import { parseTaskDate } from "@/lib/tasks/dates";
import {
  derivedAaronicPosition,
  eligible,
  planningPositions,
  positionKey,
  positionLabel,
  singleton,
} from "./catalog";
import { loadBoard } from "./load";
import { effective, status, withRoster, schoolPresidentGender } from "./projection";
import type { Assignment, Board, Command, PlanCommand, Position } from "./types";

type Tx = Prisma.TransactionClient;
export class PlanError extends Error {}

function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new PlanError(message);
}

function text(value: string, limit: number) {
  check(typeof value === "string" && value.trim().length <= limit, "Invalid or oversized text.");
  return value.trim();
}

function positionFrom(p: Position): Position {
  check(p && organisations.some((o) => o.value === p.organisation), "Select an organisation.");
  const result: Position = { organisation: p.organisation };
  if (p.quorum !== undefined) {
    check(
      p.organisation === "aaronic_priesthood_quorums" && quorums.some((q) => q.value === p.quorum),
      "Invalid quorum.",
    );
    result.quorum = p.quorum;
  }
  if (p.role !== undefined) {
    check(callingRole({ kind: "calling", ...result, role: p.role }), "Unknown calling.");
    result.role = p.role;
  } else {
    check(p.title && text(p.title, 240), "Enter a calling title.");
    result.title = p.title.trim();
  }
  if (p.group) {
    check(!result.quorum, "Choose a quorum or a group.");
    check(
      !singleton(result) || (p.organisation === "young_women" && !p.role?.startsWith("adult_")),
      "This position belongs to the organisation.",
    );
    result.group = text(p.group, 300);
  }
  check(!derivedAaronicPosition(result), "Change the bishop in the Bishopric instead.");
  return result;
}

async function replaceRoster(tx: Tx, wardId: string, board: Board, rows: Assignment[]) {
  check(Array.isArray(rows) && rows.length > 0 && rows.length <= 2000, "Invalid calling list.");
  const members = new Set(board.members.filter((m) => !m.moved).map((m) => m.id));
  const singles = new Set<string>();
  const data = rows.map((row) => {
    const position = positionFrom(row.position);
    const key = positionKey(position);
    if (singleton(position)) {
      check(!singles.has(key), "The report lists a leadership position twice. Check the selected unit.");
      singles.add(key);
    }
    check(row.memberId === null || members.has(row.memberId), "Match each person to a current ward member.");
    check(row.memberId || row.sustained === null, "A vacancy cannot have a sustained date.");
    try {
      return {
        ward_id: wardId,
        position: JSON.stringify(position),
        member_id: row.memberId,
        sustained: parseTaskDate(row.sustained, "Sustained"),
      };
    } catch {
      throw new PlanError("Invalid sustained date. Check the PDF.");
    }
  });
  check(
    data.some((row) => row.member_id),
    "Match at least one current member before replacing callings.",
  );
  const next = withRoster(board, rows);
  for (const replaced of [true, false]) {
    const ids = next.variants.flatMap((v) =>
      v.changes.filter((c) => c.kind === "release" && c.replaced === replaced).map((c) => c.id),
    );
    if (ids.length)
      await tx.calling_change.updateMany({
        where: { ward_id: wardId, id: { in: ids }, replaced: !replaced },
        data: { replaced, updated_at: new Date() },
      });
  }
  await tx.current_calling.deleteMany({ where: { ward_id: wardId } });
  await tx.current_calling.createMany({ data });
}

function variantFor(board: Board, id: string) {
  const variant = board.variants.find((v) => v.id === id);
  check(variant, "Plan not found. Refresh and try again.");
  return variant;
}

async function createVariant(
  tx: Tx,
  wardId: string,
  board: Board,
  input: Extract<PlanCommand, { action: "variant" }>,
) {
  const name = text(input.name, 70);
  const year = Number(board.today.slice(0, 4));
  check(input.year === year || input.year === year + 1, "Choose this year or next year.");
  check(
    name && !board.variants.some((v) => v.name.toLowerCase() === name.toLowerCase()),
    "Choose a unique plan name.",
  );
  const source = input.copyId ? variantFor(board, input.copyId) : null;
  const variant = await tx.calling_variant.create({ data: { ward_id: wardId, name, year: input.year } });
  if (source?.changes.length) {
    await tx.calling_change.createMany({
      data: source.changes.map((c) => ({
        ward_id: wardId,
        variant_id: variant.id,
        position: JSON.stringify(c.position),
        kind: c.kind,
        member_id: c.memberId,
        pray: c.pray,
        memo: c.memo,
        replaced: c.replaced,
      })),
    });
  }
  return variant.id;
}

async function plan(tx: Tx, wardId: string, board: Board, input: Extract<PlanCommand, { action: "plan" }>) {
  const variant = variantFor(board, input.variantId);
  const position = positionFrom(input.position);
  const key = positionKey(position);
  const same = (row: { position: Position }) => positionKey(row.position) === key;
  const current = board.current.filter(same);
  const changes = variant.changes.filter(same);
  const assignments = effective(board, variant);
  const holders = assignments.filter((r) => same(r) && r.memberId);
  const insert = async (kind: "call" | "release", memberId: string) => {
    check(!changes.some((c) => c.memberId === memberId), "Reset the existing change for this person first.");
    await tx.calling_change.create({
      data: {
        ward_id: wardId,
        variant_id: variant.id,
        position: JSON.stringify(position),
        member_id: memberId,
        kind,
      },
    });
  };
  const release = async (id: string) => {
    check(id && current.filter((row) => row.memberId === id).length === 1, "Select a single current holder.");
    await insert("release", id);
  };
  if (input.kind === "release") return release(input.memberId);
  check(input.kind === "call", "Invalid change.");
  const options = planningPositions(assignments);
  const knownGroup =
    !position.group || options.some((p) => p.organisation === position.organisation && p.group === position.group);
  check(
    options.some((p) => positionKey(p) === key) || (position.title && position.title.length <= 140 && knownGroup),
    "Choose a listed calling or enter a custom title in this organisation or one of its groups.",
  );
  const member = board.members.find((m) => m.id === input.memberId);
  check(
    member &&
      !member.moved &&
      eligible(position, member, variant.year + "-01-01", schoolPresidentGender(board.members, assignments)),
    "Choose an eligible current ward member.",
  );
  check(!current.some((r) => r.memberId === member.id), "This member already holds the calling.");
  check(
    !singleton(position) || !changes.some((c) => c.kind === "call"),
    "Reset the existing proposed call for this position first.",
  );
  if (input.replaceId) await release(input.replaceId);
  check(
    !singleton(position) || !holders.some((h) => h.memberId !== input.replaceId),
    "Release the current holder first.",
  );
  await insert("call", member.id);
}

async function editChange(
  tx: Tx,
  wardId: string,
  board: Board,
  input: Extract<PlanCommand, { changeId: string }>,
) {
  const variant = board.variants.find((v) => v.changes.some((c) => c.id === input.changeId));
  const change = variant?.changes.find((c) => c.id === input.changeId);
  check(variant && change, "Change not found. Refresh and try again.");
  const where = { id: change.id, ward_id: wardId };
  if (input.action === "reset") {
    await tx.calling_change.delete({ where });
    return;
  }
  const memo = text(input.memo, 2000);
  check(!change.task, "This change already has a task.");
  if (input.action === "note") {
    check(typeof input.pray === "boolean", "Invalid review state.");
    await tx.calling_change.update({ where, data: { memo, pray: input.pray } });
    return;
  }
  check(
    input.action === "task" && board.users.some((u) => u.id === input.assigneeId),
    "Choose a responsible ward user.",
  );
  check(status(board, variant, change) === "pending", "Review this change against the current roster first.");
  const { memberId, position: p } = change;
  check(
    board.members.some((m) => m.id === memberId && !m.moved),
    "This person has moved out.",
  );
  const { content_locale } = await tx.ward.findUniqueOrThrow({
    where: { id: wardId },
    select: { content_locale: true },
  });
  const details: CallingDetails = {
    kind: "calling",
    organisation: p.organisation,
    role: p.role,
    quorum: p.quorum,
  };
  if (p.organisation === "young_women" && youthGroups.some((g) => g.name === p.group)) details.ageGroup = p.group;
  const label = suggestedCallingTitle(details, content_locale === "de" ? "de" : "en");
  const title = label && p.group && !details.ageGroup ? `${label} (${p.group})` : label || positionLabel(p);
  const task = await createWardTask(tx, wardId, {
    type: change.kind === "call" ? "calling" : "calling_release",
    memberId,
    assignedUserId: input.assigneeId,
    description: memo,
    title,
    details,
  });
  await tx.calling_change.update({ where, data: { task_id: task.id, pray: false } });
}

export async function savePlan(wardId: string, revision: number, input: Command) {
  return prisma.$transaction(async (tx) => {
    check(Number.isSafeInteger(revision), "Invalid plan revision.");
    const claimed = await tx.ward.updateMany({
      where: { id: wardId, callings_revision: revision },
      data: { callings_revision: { increment: 1 } },
    });
    check(claimed.count, "Another leader updated callings. Refresh to review the latest changes.");
    const board = await loadBoard(tx, wardId);
    switch (input.action) {
      case "import":
        return replaceRoster(tx, wardId, board, input.rows);
      case "variant":
        return createVariant(tx, wardId, board, input);
      case "deleteVariant":
        await tx.calling_variant.delete({
          where: { ward_id: wardId, id: variantFor(board, input.variantId).id },
        });
        return;
      case "plan":
        return plan(tx, wardId, board, input);
      case "reset":
      case "note":
      case "task":
        return editChange(tx, wardId, board, input);
      default:
        throw new PlanError("Unknown plan action.");
    }
  });
}
