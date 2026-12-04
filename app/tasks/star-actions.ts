"use server";

import { revalidatePath } from "next/cache";
import { authenticatedAction } from "@/lib/auth/action";
import type { SessionIdentity } from "@/lib/auth/action-result";
import { prisma } from "@/lib/prisma";

export async function setTaskStarred(
  identity: SessionIdentity | null,
  taskId: string,
  starred: boolean,
) {
  return authenticatedAction(identity, async (user) => {
    if (typeof taskId !== "string" || !taskId || typeof starred !== "boolean") {
      throw new Error("Invalid task star.");
    }
    await prisma.$transaction(async (tx) => {
      const task = await tx.task.findFirst({
        where: { id: taskId, ward_id: user.ward_id },
        select: { id: true },
      });
      if (!task) throw new Error("Task not found.");

      const key = { user_id: user.id, task_id: task.id };
      if (starred) {
        await tx.task_star.upsert({
          where: { user_id_task_id: key },
          create: key,
          update: {},
        });
      } else {
        await tx.task_star.deleteMany({ where: key });
      }
    });
    revalidatePath("/tasks");
  });
}
