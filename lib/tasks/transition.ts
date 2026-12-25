import { completeCalling } from "@/lib/callings/calling-task";
import type { Prisma } from "@/generated/prisma/client";
import { resolveHymnLocale } from "@/lib/hymns/locales";
import { parseItemMetadata } from "@/lib/sunday-meetings/types";
import { resolveStateAssignee } from "./assignment";
import { withAaronicSustaining } from "./calling-details";
import { suggestedCallingTitle } from "./calling-title";
import { parseTaskDate } from "./dates";
import {
  memberBirthYear,
  parseTaskDetails,
  resolveTaskType,
  validateTaskDetails,
} from "./details";
import { taskEditValues, type TaskEdit, type TaskPatch } from "./edit";
import { loadTaskTypes } from "./loader";
import type { TaskType } from "./types";
import { findTaskState, findTaskType, getPreviousState } from "./utils";

type Transaction = Prisma.TransactionClient;
type OwnerUpdate = { ownerUserId: string | null };

export async function checkUser(
  tx: Transaction, wardId: string, id: string | null, role: "owner" | "assignee",
) {
  if (id === null) return;
  if (!id || typeof id !== "string" || !await tx.user.findFirst({
    where: { id, ward_id: wardId }, select: { id: true },
  })) throw new Error(`Invalid ${role}.`);
}

export async function taskContent(
  tx: Transaction, wardId: string, base: TaskType,
  input: Pick<TaskEdit, "memberId" | "title" | "details">,
  existing?: { member_id: string | null; title: string | null; details: string | null },
) {
  const memberId = input.memberId || null;
  let title = input.title?.trim() || null;
  const member = memberId ? await tx.member.findFirst({
    where: { id: memberId, ward_id: wardId }, select: { birth_date: true },
  }) : null;
  if (memberId && !member) throw new Error("Invalid member.");
  let details = existing?.details === null && !input.details ? null :
    validateTaskDetails(base.type, input.details, memberBirthYear(member?.birth_date ?? null));
  if (details?.kind === "calling") {
    const previous = parseTaskDetails(base.type, existing?.details ?? null);
    details = withAaronicSustaining(details, base.configuration.aaronicSustaining,
      previous?.kind === "calling" ? previous : undefined);
  }
  const titleOnlyOrdination = details?.kind === "priesthood_aaronic" &&
    existing?.details && !existing.member_id && existing.title;
  if (!member && !titleOnlyOrdination && (details?.kind === "calling" || details?.kind === "priesthood_aaronic")) {
    throw new Error("Select a member.");
  }
  if (details?.kind === "member_welcome" && member) title = null;
  if (details?.kind === "calling" && details.role && !title) {
    const ward = await tx.ward.findUniqueOrThrow({ where: { id: wardId }, select: { content_locale: true } });
    title = suggestedCallingTitle(details, resolveHymnLocale(ward.content_locale) ?? "en") || null;
  }
  if (!memberId && !title) throw new Error("A task requires either a title or a member.");
  return { member_id: memberId, title, details: details ? JSON.stringify(details) : null };
}

async function recordWelcome(tx: Transaction, wardId: string, taskId: string) {
  const item = await tx.sunday_meeting_item.findFirst({
    where: { task_id: taskId, type: "member_welcome", sunday_meeting: { ward_id: wardId } },
    include: { task: { include: { member: true } }, member: true },
  });
  if (!item?.task || parseItemMetadata(item.metadata)?.welcomed) return;
  const details = parseTaskDetails(item.task.type, item.task.details);
  if (details?.kind !== "member_welcome") return;
  const member = item.member ?? item.task.member;
  const name = item.person_name || (member
    ? `${member.first_name} ${member.last_name}`.trim() : item.task.title);
  if (!name) throw new Error("Enter a name before completing the welcome.");
  await tx.sunday_meeting_item.update({
    where: { id: item.id },
    data: {
      person_member_id: null, person_name: name,
      metadata: JSON.stringify({ welcomed: true, welcomeReason: details.reason }),
      updated_at: new Date(),
    },
  });
}

export type TaskChange =
  | { kind: "edit"; patch: TaskPatch }
  | { kind: "state"; state: string; owner?: OwnerUpdate }
  | { kind: "reopen" };

export async function updateTask(
  tx: Transaction, wardId: string, taskId: string, change: TaskChange,
) {
  const task = await tx.task.findFirst({ where: { id: taskId, ward_id: wardId } });
  if (!task) throw new Error("Task not found.");
  const base = findTaskType(await loadTaskTypes(wardId, tx), task.type);
  if (!base) throw new Error("Task type not found.");
  const draft = change.kind === "edit" ? {
    ...taskEditValues({ ...task, details: parseTaskDetails(task.type, task.details) }),
    ...change.patch,
  } : null;
  const content = draft
    ? await taskContent(tx, wardId, base, draft, task)
    : task;
  const details = parseTaskDetails(task.type, content.details);
  const type = resolveTaskType(base, details);
  const current = findTaskState(type, task.state);
  const state = change.kind === "reopen"
    ? (current?.state_group === "closed" ? getPreviousState(type, task.state)?.state : null) ?? task.state
    : change.kind === "edit" ? change.patch.state ?? task.state : change.state;
  const target = findTaskState(type, state);
  if (!target) throw new Error(`Unknown state "${state}".`);

  if (!draft && details?.kind === "priesthood_aaronic" && target.sunday_meeting_item_type === "sustain" && task.member_id) {
    const member = await tx.member.findFirstOrThrow({
      where: { id: task.member_id, ward_id: wardId }, select: { birth_date: true },
    });
    validateTaskDetails(task.type, details, memberBirthYear(member.birth_date));
  }

  if (draft && task.type === "calling" && task.details !== content.details) {
    const scheduled = await tx.sunday_meeting_item.findUnique({
      where: { task_id: taskId }, select: { type: true },
    });
    if (scheduled && !type.states.some(s => s.sunday_meeting_item_type === scheduled.type)) {
      throw new Error("Remove the scheduled calling from Ward business before changing its audience.");
    }
  }

  const owner = change.kind === "state" ? change.owner : draft;
  if (owner) await checkUser(tx, wardId, owner.ownerUserId, "owner");
  if (draft) await checkUser(tx, wardId, draft.assignedUserId, "assignee");
  const ownerId = owner ? owner.ownerUserId : task.owner_user_id;
  const changed = state !== task.state;
  const applyPolicy = change.kind === "reopen" ? changed && target.assign_to_owner
    : changed || (change.kind === "state" && !target.assign_to_owner);
  const assignee = applyPolicy ? resolveStateAssignee(target, ownerId) : undefined;
  const closing = target.state_group === "closed" && change.kind !== "reopen";
  const saved = await tx.task.update({
    where: { id: taskId },
    data: {
      ...(draft ? {
        title: content.title, member_id: content.member_id, details: content.details,
        description: draft.description?.trim() || null,
        due_date: parseTaskDate(draft.dueDate, "Due date"),
        hide_until_date: parseTaskDate(draft.hideUntilDate, "Hide until"),
      } : {}),
      state,
      ...(owner ? { owner_user_id: ownerId } : {}),
      assigned_user_id: assignee !== undefined ? assignee : draft?.assignedUserId,
      completed_at: closing ? task.completed_at ?? new Date().toISOString() : null,
      updated_at: new Date(),
    },
  });
  if (closing && !task.completed_at && !task.calling_roster_handled &&
      (task.type === "calling" || task.type === "calling_release")) {
    return completeCalling(tx, saved);
  }
  if (closing && task.type === "member_welcome") await recordWelcome(tx, wardId, taskId);
}

export function transitionTask(
  tx: Transaction, wardId: string, taskId: string, state: string, owner?: OwnerUpdate,
) {
  return updateTask(tx, wardId, taskId, { kind: "state", state, owner });
}
