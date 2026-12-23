"use server";

import { revalidatePath } from "next/cache";
import { authenticatedAction } from "@/lib/auth/action";
import type { SessionIdentity } from "@/lib/auth/action-result";
import { prisma } from "@/lib/prisma";
import { setAaronicSustaining } from "@/lib/tasks/aaronic-sustaining";
import type { AaronicSustaining } from "@/lib/tasks/calling-details";
import { patchTaskConfiguration } from "@/lib/tasks/task-configuration";
import { loadTaskTypes } from "@/lib/tasks/loader";
import type { StateAssignment } from "@/lib/tasks/assignment";
import { findTaskState, findTaskType } from "@/lib/tasks/utils";

export async function updateTaskType(
  identity: SessionIdentity | null,
  type: string,
  input: { name?: string; durationMinutes?: number },
) {
  return authenticatedAction(identity, async (user) => {
    const wardId = user.ward_id;

    await prisma.$transaction(async tx => {
      const existing = await tx.task_type.findUnique({
        where: { ward_id_type: { ward_id: wardId, type } },
      });
      if (!existing) {
        throw new Error("Task types cannot be created from settings.");
      }

      const name = input.name?.trim();
      await tx.task_type.update({
        where: { ward_id_type: { ward_id: wardId, type } },
        data: {
          ...(name ? { name } : {}),
          ...(input.durationMinutes === undefined ? {} : {
            configuration: patchTaskConfiguration(existing.configuration, { durationMinutes: input.durationMinutes }),
          }),
          updated_at: new Date(),
        },
      });
    });

    revalidatePath("/tasks");
    revalidatePath("/tasks/settings");
  });
}

export async function updateAaronicSustaining(
  identity: SessionIdentity | null,
  setting: AaronicSustaining,
) {
  return authenticatedAction(identity, async user => {
    await prisma.$transaction(tx => setAaronicSustaining(tx, user.ward_id, setting));
    revalidatePath("/tasks/settings");
    revalidatePath("/tasks");
    revalidatePath("/meetings/sunday/[date]", "page");
    revalidatePath("/meetings/sunday/[date]/leading", "page");
  });
}

export async function updateStateAssignee(
  identity: SessionIdentity | null,
  taskType: string,
  state: string,
  assignment: StateAssignment,
) {
  return authenticatedAction(identity, async (user) => {
    const wardId = user.ward_id;

    const taskTypes = await loadTaskTypes(wardId);
    const typeDef = findTaskType(taskTypes, taskType);
    if (!typeDef || !findTaskState(typeDef, state)) {
      throw new Error("Task state not found.");
    }

    if (!assignment || !["keep", "owner", "user"].includes(assignment.kind)) {
      throw new Error("Invalid assignment policy.");
    }
    const userId = assignment.kind === "user" ? assignment.userId : null;
    if (assignment.kind === "user" && (typeof userId !== "string" || !userId)) {
      throw new Error("Invalid assignee.");
    }

    if (userId) {
      const assignee = await prisma.user.findUnique({
        where: { id: userId },
        select: { ward_id: true },
      });
      if (!assignee || assignee.ward_id !== wardId) {
        throw new Error("Invalid assignee.");
      }
    }

    if (assignment.kind !== "keep") {
      await prisma.task_type_state_assignment.upsert({
        where: {
          ward_id_task_type_state: {
            ward_id: wardId,
            task_type: taskType,
            state,
          },
        },
        create: {
          ward_id: wardId,
          task_type: taskType,
          state,
          assign_to_user_id: userId,
          assign_to_owner: assignment.kind === "owner",
        },
        update: {
          assign_to_user_id: userId,
          assign_to_owner: assignment.kind === "owner",
          updated_at: new Date(),
        },
      });
    } else {
      await prisma.task_type_state_assignment.deleteMany({
        where: { ward_id: wardId, task_type: taskType, state },
      });
    }

    revalidatePath("/tasks");
    revalidatePath("/tasks/settings");
  });
}
