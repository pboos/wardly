"use server";

import { revalidatePath } from "next/cache";
import { ActionError } from "@/lib/actions/action-error";
import { authenticatedAction } from "@/lib/auth/action";
import type { SessionIdentity } from "@/lib/auth/action-result";
import { CallingConflict } from "@/lib/callings/calling-task";
import { getServerTranslator } from "@/lib/i18n/server-translator";
import { prisma } from "@/lib/prisma";
import { parseItemMetadata } from "@/lib/sunday-meetings/types";
import type { TaskPatch } from "@/lib/tasks/edit";
import { createWardTask, type NewTask } from "@/lib/tasks/create";
import { checkUser, updateTask, type TaskChange } from "@/lib/tasks/transition";

function refreshTasks() {
  revalidatePath("/tasks");
  revalidatePath("/callings");
  revalidatePath("/meetings/sunday/[date]", "page");
  revalidatePath("/meetings/sunday/[date]/leading", "page");
}

export async function createTask(
  identity: SessionIdentity | null,
  input: NewTask,
) {
  return authenticatedAction(identity, async (user) => {
    await prisma.$transaction(tx => createWardTask(tx, user.ward_id, input));
    refreshTasks();
  });
}

async function saveChange(wardId: string, taskId: string, change: TaskChange) {
  try {
    const result = await prisma.$transaction(tx => updateTask(tx, wardId, taskId, change));
    refreshTasks();
    if (!result) return;
    const t = await getServerTranslator("tasks.errors");
    return { notice: t(result.notice) };
  } catch (error) {
    if (error instanceof CallingConflict) {
      const t = await getServerTranslator("tasks.errors");
      return { error: t(error.key) };
    }
    throw error;
  }
}

export async function saveTaskEdit(
  identity: SessionIdentity | null, taskId: string, patch: TaskPatch,
) {
  return authenticatedAction(identity, user => saveChange(user.ward_id, taskId, { kind: "edit", patch }));
}

export async function changeTaskState(
  identity: SessionIdentity | null,
  taskId: string,
  toState: string,
  ownerUpdate?: { ownerUserId: string | null },
) {
  return authenticatedAction(identity, user =>
    saveChange(user.ward_id, taskId, { kind: "state", state: toState, owner: ownerUpdate }),
  );
}

export async function updateTaskAssignee(
  identity: SessionIdentity | null,
  taskId: string,
  assignedUserId: string | null,
) {
  return authenticatedAction(identity, async user => {
    await checkUser(prisma, user.ward_id, assignedUserId, "assignee");
    await prisma.task.updateMany({
      where: { id: taskId, ward_id: user.ward_id },
      data: { assigned_user_id: assignedUserId, updated_at: new Date() },
    });
    revalidatePath("/tasks");
    revalidatePath("/callings");
  });
}

export async function updateTaskOwner(
  identity: SessionIdentity | null,
  taskId: string,
  ownerUserId: string | null,
) {
  return authenticatedAction(identity, async user => {
    const ownerId = ownerUserId || null;
    await checkUser(prisma, user.ward_id, ownerId, "owner");
    const result = await prisma.task.updateMany({
      where: { id: taskId, ward_id: user.ward_id },
      data: { owner_user_id: ownerId, updated_at: new Date() },
    });
    if (result.count === 0) {
      const t = await getServerTranslator("tasks.errors");
      throw new ActionError(t("taskNotFound"));
    }
    revalidatePath("/tasks");
  });
}

export async function deleteTask(identity: SessionIdentity | null, taskId: string) {
  return authenticatedAction(identity, async user => {
    await prisma.$transaction(async tx => {
      const item = await tx.sunday_meeting_item.findFirst({
        where: {
          task_id: taskId, type: "member_welcome",
          task: { ward_id: user.ward_id, type: "member_welcome" },
          sunday_meeting: { ward_id: user.ward_id },
        },
        select: { id: true, metadata: true },
      });
      if (item && parseItemMetadata(item.metadata)?.welcomed) {
        await tx.sunday_meeting_item.update({
          where: { id: item.id }, data: { task_id: null, updated_at: new Date() },
        });
      }
      await tx.task.deleteMany({ where: { id: taskId, ward_id: user.ward_id } });
    });
    refreshTasks();
  });
}

export async function reopenTask(identity: SessionIdentity | null, taskId: string) {
  return authenticatedAction(identity, async user => {
    await prisma.$transaction(tx => updateTask(tx, user.ward_id, taskId, { kind: "reopen" }));
    refreshTasks();
  });
}
