"use server";

import { revalidatePath } from "next/cache";
import { authenticatedAction } from "@/lib/auth/action";
import type { SessionIdentity } from "@/lib/auth/action-result";
import { prisma } from "@/lib/prisma";
import { storedConfiguration } from "@/lib/tasks/defaults";
import { loadTaskTypes } from "@/lib/tasks/loader";
import type { StateAssignment } from "@/lib/tasks/assignment";
import {
  canConfigureSustain,
  isConfigurableSustainAudience,
} from "@/lib/tasks/sustain";
import { findTaskState, findTaskType } from "@/lib/tasks/utils";

export async function updateTaskType(
  identity: SessionIdentity | null,
  type: string,
  input: { name?: string; durationMinutes?: number },
) {
  return authenticatedAction(identity, async (user) => {
    const where = { ward_id_type: { ward_id: user.ward_id, type } };
    const name = input.name?.trim();
    await prisma.$transaction(async (tx) => {
      const existing = await tx.task_type.findUnique({ where });
      if (!existing) {
        throw new Error("Task types cannot be created from settings.");
      }

      await tx.task_type.update({
        where,
        data: {
          ...(name ? { name } : {}),
          ...(input.durationMinutes === undefined ? {} : {
            configuration: JSON.stringify({
              ...storedConfiguration(existing.configuration),
              durationMinutes: input.durationMinutes,
            }),
          }),
          updated_at: new Date(),
        },
      });
    });

    revalidatePath("/tasks");
    revalidatePath("/tasks/settings");
  });
}

export async function updateTaskTypeSustainBy(
  identity: SessionIdentity | null,
  type: string,
  sustainBy: string,
) {
  return authenticatedAction(identity, async (user) => {
    if (!isConfigurableSustainAudience(sustainBy)) {
      throw new Error("Choose Quorum or Ward.");
    }

    const wardId = user.ward_id;
    const where = { ward_id_type: { ward_id: wardId, type } };
    await prisma.$transaction(async (tx) => {
      const typeDef = findTaskType(await loadTaskTypes(wardId, tx), type);
      if (!typeDef || !canConfigureSustain(typeDef)) {
        throw new Error("Sustaining cannot be configured for this task type.");
      }

      const existing = await tx.task_type.findUnique({ where });
      const configuration = JSON.stringify({
        ...storedConfiguration(existing?.configuration),
        sustainBy,
      });

      await tx.task_type.upsert({
        where,
        create: {
          ward_id: wardId,
          type,
          name: typeDef.name,
          name_short: typeDef.name_short,
          color: typeDef.color,
          enabled: typeDef.enabled,
          configuration,
        },
        update: { configuration, updated_at: new Date() },
      });
    });

    revalidatePath("/tasks");
    revalidatePath("/tasks/settings");
    revalidatePath("/meetings/sunday");
    revalidatePath("/meetings/sunday/[date]", "page");
    revalidatePath("/meetings/sunday/[date]/leading", "page");
    revalidatePath("/meetings/sunday/upcoming");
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
