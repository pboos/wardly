"use server";

import { revalidatePath } from "next/cache";
import { authenticatedAction } from "@/lib/auth/action";
import type { SessionIdentity } from "@/lib/auth/action-result";
import { prisma } from "@/lib/prisma";
import { DEFAULT_TASK_TYPES, parseConfiguration } from "@/lib/tasks/defaults";
import { loadTaskTypes } from "@/lib/tasks/loader";
import type { TaskTypeConfiguration } from "@/lib/tasks/types";
import type { StateAssignment } from "@/lib/tasks/assignment";
import { findTaskState, findTaskType } from "@/lib/tasks/utils";

export async function updateTaskType(
  identity: SessionIdentity | null,
  type: string,
  input: { name?: string; durationMinutes?: number },
) {
  return authenticatedAction(identity, async (user) => {
    const wardId = user.ward_id;

    const existing = await prisma.task_type.findUnique({
      where: { ward_id_type: { ward_id: wardId, type } },
    });
    if (!existing) {
      throw new Error("Task types cannot be created from settings.");
    }

    const name = input.name?.trim();
    const defaultConfiguration = DEFAULT_TASK_TYPES.find(
      (defaultType) => defaultType.type === type,
    )?.configuration;
    const config: TaskTypeConfiguration = parseConfiguration(
      existing.configuration,
      defaultConfiguration,
    );
    if (input.durationMinutes !== undefined) {
      config.durationMinutes = input.durationMinutes;
    }

    await prisma.task_type.update({
      where: { ward_id_type: { ward_id: wardId, type } },
      data: {
        ...(name ? { name } : {}),
        configuration: JSON.stringify(config),
        updated_at: new Date(),
      },
    });

    revalidatePath("/tasks");
    revalidatePath("/tasks/settings");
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
