"use server";

import { revalidatePath } from "next/cache";
import { authenticatedAction } from "@/lib/auth/action";
import type { SessionIdentity } from "@/lib/auth/action-result";
import { prisma } from "@/lib/prisma";
import { parseItemMetadata } from "@/lib/sunday-meetings/types";
import type { TaskPatch } from "@/lib/tasks/edit";
import type { TaskDetails } from "@/lib/tasks/details";
import { loadTaskTypes } from "@/lib/tasks/loader";
import { findTaskType } from "@/lib/tasks/utils";
import {
  checkUser, taskContent, transitionTask, updateTask,
} from "@/lib/tasks/transition";

function refreshTasks() {
  revalidatePath("/tasks");
  revalidatePath("/meetings/sunday/[date]", "page");
  revalidatePath("/meetings/sunday/[date]/leading", "page");
}

export async function createTask(
  identity: SessionIdentity | null,
  input: {
    type: string;
    title?: string | null;
    memberId?: string | null;
    assignedUserId?: string | null;
    description?: string | null;
    details?: TaskDetails | null;
  },
) {
  return authenticatedAction(identity, async (user) => {
    const wardId = user.ward_id;
    await prisma.$transaction(async tx => {
      const type = findTaskType(await loadTaskTypes(wardId, tx), input.type);
      if (!type) throw new Error(`Unknown task type "${input.type}".`);
      if (!type.enabled) throw new Error(`Task type "${input.type}" is disabled.`);
      const initial = type.states[0];
      if (!initial) throw new Error(`Task type "${input.type}" has no states.`);
      const content = await taskContent(tx, wardId, input.type, {
        memberId: input.memberId ?? null,
        title: input.title ?? null,
        details: input.details ?? null,
      });
      const assignedUserId = input.assignedUserId || null;
      await checkUser(tx, wardId, assignedUserId, "assignee");
      await tx.task.create({
        data: {
          ward_id: wardId,
          type: input.type,
          state: initial.state,
          ...content,
          description: input.description?.trim() || null,
          assigned_user_id: assignedUserId,
          owner_user_id: assignedUserId,
          duration_minutes: type.configuration.durationMinutes ?? null,
          completed_at: initial.state_group === "closed" ? new Date().toISOString() : null,
        },
      });
    });
    refreshTasks();
  });
}

export async function saveTaskEdit(
  identity: SessionIdentity | null, taskId: string, patch: TaskPatch,
) {
  return authenticatedAction(identity, async user => {
    await prisma.$transaction(tx => updateTask(tx, user.ward_id, taskId, { kind: "edit", patch }));
    refreshTasks();
  });
}

export async function changeTaskState(
  identity: SessionIdentity | null,
  taskId: string,
  toState: string,
  ownerUpdate?: { ownerUserId: string | null },
) {
  return authenticatedAction(identity, async user => {
    await prisma.$transaction(tx => transitionTask(tx, user.ward_id, taskId, toState, ownerUpdate));
    refreshTasks();
  });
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
    if (result.count === 0) throw new Error("Task not found.");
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
