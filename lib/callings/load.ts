import type { Prisma } from "@/generated/prisma/client";
import { localToday } from "@/lib/sunday-meetings/calendar";
import { parseTaskDetails, resolveTaskType } from "@/lib/tasks/details";
import { loadTaskTypes } from "@/lib/tasks/loader";
import type { Board, Change, Position } from "./types";

export async function loadBoard(db: Prisma.TransactionClient, wardId: string): Promise<Board> {
  return (await loadBoardSnapshot(db, wardId)).board;
}

export async function loadBoardSnapshot(db: Prisma.TransactionClient, wardId: string) {
  const where = { ward_id: wardId };
  const ward = await db.ward.findUniqueOrThrow({
    where: { id: wardId },
    select: { name: true, time_zone: true, callings_revision: true },
  });
  const [current, variants, members, users, types] = await Promise.all([
    db.current_calling.findMany({ where }),
    db.calling_variant.findMany({
      where,
      orderBy: { created_at: "asc" },
      include: {
        changes: {
          orderBy: { created_at: "asc" },
          include: {
            task: {
              select: {
                id: true,
                ward_id: true,
                state: true,
                type: true,
                details: true,
                assigned_user_id: true,
              },
            },
          },
        },
      },
    }),
    db.member.findMany({
      where,
      orderBy: [{ last_name: "asc" }, { first_name: "asc" }],
      select: {
        id: true,
        first_name: true,
        last_name: true,
        gender: true,
        birth_date: true,
        is_moved_out: true,
        tag_assignments: {
          where: { tag: { is_default_excluded: true } },
          select: { tag: { select: { name: true } } },
        },
      },
    }),
    db.user.findMany({ where, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    loadTaskTypes(wardId, db),
  ]);
  const board: Board = {
    revision: ward.callings_revision,
    ward: ward.name,
    today: localToday(ward.time_zone),
    users,
    members: members.map((m) => ({
      id: m.id,
      first: m.first_name,
      last: m.last_name,
      birth: m.birth_date,
      gender: m.gender,
      moved: m.is_moved_out,
      excluded: m.tag_assignments.map((t) => t.tag.name),
    })),
    current: current.map((row) => ({
      position: JSON.parse(row.position) as Position,
      memberId: row.member_id,
      sustained: row.sustained,
    })),
    variants: variants.map(({ id, name, year, changes }) => ({
      id,
      name,
      year,
      changes: changes.map((c): Change => {
        const task = c.task;
        const base = types.find((t) => t.type === task?.type);
        const type = task && base && resolveTaskType(base, parseTaskDetails(task.type, task.details));
        return {
          id: c.id,
          memberId: c.member_id,
          position: JSON.parse(c.position) as Position,
          replaced: c.replaced,
          kind: c.kind === "release" ? "release" : "call",
          memo: c.memo,
          pray: c.pray,
          task:
            task?.ward_id === wardId
              ? {
                  id: task.id,
                  state: task.state,
                  status: type?.states.find((s) => s.state === task.state)?.label ?? task.state,
                  labelType: type
                    ? { type: type.type, source: type.source, states: type.states.filter((s) => s.state === task.state) }
                    : null,
                  assignee: users.find((user) => user.id === task.assigned_user_id)?.name ?? null,
                }
              : null,
        };
      }),
    })),
  };
  return { board, current };
}
