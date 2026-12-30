"use server";

import { revalidatePath } from "next/cache";
import { ActionError } from "@/lib/actions/action-error";
import { authenticatedAction } from "@/lib/auth/action";
import type { SessionIdentity } from "@/lib/auth/action-result";
import { getServerTranslator } from "@/lib/i18n/server-translator";
import { prisma } from "@/lib/prisma";

export async function setTaskStarred(
  identity: SessionIdentity | null,
  taskId: string,
  starred: boolean,
) {
  return authenticatedAction(identity, async (user) => {
    const t = await getServerTranslator("tasks.errors");
    if (typeof taskId !== "string" || !taskId || typeof starred !== "boolean") {
      throw new ActionError(t("invalidStar"));
    }
    await prisma.$transaction(async (tx) => {
      const task = await tx.task.findFirst({
        where: { id: taskId, ward_id: user.ward_id },
        select: { id: true },
      });
      if (!task) throw new ActionError(t("taskNotFound"));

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
