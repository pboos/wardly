"use server";

import { revalidatePath } from "next/cache";
import { ActionError } from "@/lib/actions/action-error";
import { authenticatedAction } from "@/lib/auth/action";
import type { SessionIdentity } from "@/lib/auth/action-result";
import { getServerTranslator } from "@/lib/i18n/server-translator";
import { prisma } from "@/lib/prisma";
import { parseTaskDate, TaskDateError } from "@/lib/tasks/dates";

export async function updateTaskDates(
  identity: SessionIdentity | null,
  taskId: string,
  input: { dueDate?: string | null; hideUntilDate?: string | null },
) {
  return authenticatedAction(identity, async (user) => {
    const t = await getServerTranslator("tasks");
    const parse = (value: unknown, field: "dueDate" | "hideUntil") => {
      try {
        return parseTaskDate(value, t(`dateFields.${field}`));
      } catch (error) {
        if (!(error instanceof TaskDateError)) throw error;
        throw new ActionError(t(`dateFields.errors.${error.code}`, { field: t(`dateFields.${field}`) }));
      }
    };
    const patch = {
      ...("dueDate" in input ? { due_date: parse(input.dueDate, "dueDate") } : {}),
      ...("hideUntilDate" in input ? { hide_until_date: parse(input.hideUntilDate, "hideUntil") } : {}),
    };
    if (Object.keys(patch).length === 0) return;
    const result = await prisma.task.updateMany({
      where: { id: taskId, ward_id: user.ward_id },
      data: { ...patch, updated_at: new Date() },
    });
    if (result.count === 0) throw new ActionError(t("errors.taskNotFound"));
    revalidatePath("/tasks");
  });
}
