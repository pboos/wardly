import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { englishFallback, type Messages } from "@/lib/i18n/messages";
import { prisma } from "@/lib/prisma";
import { createWardTask } from "@/lib/tasks/create";
import { callingRole, organisations, quorums } from "@/lib/tasks/calling-details";
import { parseTaskDate } from "@/lib/tasks/dates";
import {
  derivedAaronicPosition,
  eligible,
  planningPositions,
  positionKey,
  singleton,
} from "./catalog";
import { taskFields } from "./calling-task";
import { reconcileReleases } from "./reconcile";
import { loadBoard } from "./load";
import { effective, status, schoolPresidentGender } from "./projection";
import type { Assignment, Board, Command, PlanCommand, PlanStep, Position } from "./types";

type Tx = Prisma.TransactionClient;
export type PlanErrorKey = keyof Messages["callings"]["errors"];

/** Invalid plan input; `message` is English, actions translate `key` via `callings.errors`. */
export class PlanError extends Error {
  readonly key: PlanErrorKey;

  constructor(key: PlanErrorKey) {
    super(englishFallback(key, "callings.errors"));
    this.name = "PlanError";
    this.key = key;
  }
}

function check(condition: unknown, key: PlanErrorKey): asserts condition {
  if (!condition) throw new PlanError(key);
}

function text(value: string, limit: number) {
  check(typeof value === "string" && value.trim().length <= limit, "invalidText");
  return value.trim();
}

function positionFrom(p: Position): Position {
  check(p && organisations.some((o) => o.value === p.organisation), "selectOrganisation");
  const result: Position = { organisation: p.organisation };
  if (p.quorum !== undefined) {
    check(
      p.organisation === "aaronic_priesthood_quorums" && quorums.some((q) => q.value === p.quorum),
      "invalidQuorum",
    );
    result.quorum = p.quorum;
  }
  if (p.role !== undefined) {
    check(callingRole({ kind: "calling", ...result, role: p.role }), "unknownCalling");
    result.role = p.role;
  } else {
    check(p.title && text(p.title, 240), "enterTitle");
    result.title = p.title.trim();
  }
  if (p.group) {
    check(!result.quorum, "quorumOrGroup");
    check(
      !singleton(result) || (p.organisation === "young_women" && !p.role?.startsWith("adult_")),
      "organisationLevelPosition",
    );
    result.group = text(p.group, 300);
  }
  check(!derivedAaronicPosition(result), "changeBishop");
  return result;
}

async function replaceRoster(tx: Tx, wardId: string, board: Board, rows: Assignment[]) {
  check(Array.isArray(rows) && rows.length > 0 && rows.length <= 2000, "invalidList");
  const members = new Set(board.members.filter((m) => !m.moved).map((m) => m.id));
  const singles = new Set<string>();
  const data = rows.map((row) => {
    const position = positionFrom(row.position);
    const key = positionKey(position);
    if (singleton(position)) {
      check(!singles.has(key), "duplicateLeadership");
      singles.add(key);
    }
    check(row.memberId === null || members.has(row.memberId), "matchEachPerson");
    check(row.memberId || row.sustained === null, "vacancySustained");
    try {
      return {
        ward_id: wardId,
        position: JSON.stringify(position),
        member_id: row.memberId,
        sustained: parseTaskDate(row.sustained, "Sustained"),
      };
    } catch {
      throw new PlanError("invalidSustained");
    }
  });
  check(
    data.some((row) => row.member_id),
    "matchOne",
  );
  await reconcileReleases(tx, wardId, board, rows);
  await tx.current_calling.deleteMany({ where: { ward_id: wardId } });
  await tx.current_calling.createMany({ data });
}

function variantFor(board: Board, id: string) {
  const variant = board.variants.find((v) => v.id === id);
  check(variant, "planNotFound");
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
  check(input.year === year || input.year === year + 1, "chooseYear");
  check(
    name && !board.variants.some((v) => v.name.toLowerCase() === name.toLowerCase()),
    "uniqueName",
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
    check(!changes.some((c) => c.memberId === memberId), "resetPersonChange");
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
    check(id && current.filter((row) => row.memberId === id).length === 1, "singleHolder");
    await insert("release", id);
  };
  if (input.kind === "release") return release(input.memberId);
  check(input.kind === "call", "invalidChange");
  const options = planningPositions(assignments);
  const knownGroup =
    !position.group || options.some((p) => p.organisation === position.organisation && p.group === position.group);
  check(
    options.some((p) => positionKey(p) === key) || (position.title && position.title.length <= 140 && knownGroup),
    "listedOrCustom",
  );
  const member = board.members.find((m) => m.id === input.memberId);
  check(
    member &&
      !member.moved &&
      eligible(position, member, variant.year + "-01-01", schoolPresidentGender(board.members, assignments)),
    "eligibleMember",
  );
  check(!current.some((r) => r.memberId === member.id), "alreadyHolds");
  check(
    !singleton(position) || !changes.some((c) => c.kind === "call"),
    "resetProposedCall",
  );
  if (input.replaceId) await release(input.replaceId);
  check(
    !singleton(position) || !holders.some((h) => h.memberId !== input.replaceId),
    "releaseHolder",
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
  check(variant && change, "changeNotFound");
  const where = { id: change.id, ward_id: wardId };
  if (input.action === "reset") {
    if (change.task) {
      await tx.task.update({
        where: { id: change.task.id, ward_id: wardId },
        data: { calling_roster_handled: true },
      });
    }
    await tx.calling_change.delete({ where });
    return;
  }
  const memo = text(input.memo, 2000);
  check(!change.task, "hasTask");
  if (input.action === "note") {
    check(typeof input.pray === "boolean", "invalidReview");
    await tx.calling_change.update({ where, data: { memo, pray: input.pray } });
    return;
  }
  check(
    input.action === "task" && board.users.some((u) => u.id === input.assigneeId),
    "chooseResponsible",
  );
  check(status(board, variant, change) === "pending", "reviewFirst");
  const { memberId, position: p } = change;
  check(
    board.members.some((m) => m.id === memberId && !m.moved),
    "movedOut",
  );
  const { content_locale } = await tx.ward.findUniqueOrThrow({
    where: { id: wardId },
    select: { content_locale: true },
  });
  const task = await createWardTask(tx, wardId, {
    type: change.kind === "call" ? "calling" : "calling_release",
    memberId,
    assignedUserId: input.assigneeId,
    description: memo,
    ...taskFields(p, content_locale === "de" ? "de" : "en"),
  });
  await tx.calling_change.update({ where, data: { task_id: task.id, pray: false } });
}

async function batch(tx: Tx, wardId: string, board: Board, steps: PlanStep[]) {
  check(Array.isArray(steps) && steps.length > 0 && steps.length <= 3, "unknownAction");
  const variantIds = new Set(
    steps.map((step) =>
      step?.action === "plan"
        ? step.variantId
        : board.variants.find((v) => v.changes.some((c) => c.id === step?.changeId))?.id,
    ),
  );
  check(variantIds.size === 1 && !variantIds.has(undefined), "unknownAction");
  for (const [index, step] of steps.entries()) {
    const latest = index ? await loadBoard(tx, wardId) : board;
    if (step?.action === "plan") await plan(tx, wardId, latest, step);
    else if (step?.action === "reset") await editChange(tx, wardId, latest, step);
    else throw new PlanError("unknownAction");
  }
}

export async function savePlan(wardId: string, revision: number, input: Command) {
  return prisma.$transaction(async (tx) => {
    check(Number.isSafeInteger(revision), "invalidRevision");
    const claimed = await tx.ward.updateMany({
      where: { id: wardId, callings_revision: revision },
      data: { callings_revision: { increment: 1 } },
    });
    check(claimed.count, "staleRevision");
    const board = await loadBoard(tx, wardId);
    switch (input.action) {
      case "import":
        return replaceRoster(tx, wardId, board, input.rows);
      case "variant":
        return createVariant(tx, wardId, board, input);
      case "deleteVariant": {
        const variant = variantFor(board, input.variantId);
        await tx.task.updateMany({
          where: { ward_id: wardId, calling_changes: { some: { variant_id: variant.id } } },
          data: { calling_roster_handled: true },
        });
        await tx.calling_variant.delete({ where: { ward_id: wardId, id: variant.id } });
        return;
      }
      case "plan":
        return plan(tx, wardId, board, input);
      case "batch":
        return batch(tx, wardId, board, input.steps);
      case "reset":
      case "note":
      case "task":
        return editChange(tx, wardId, board, input);
      default:
        throw new PlanError("unknownAction");
    }
  });
}
