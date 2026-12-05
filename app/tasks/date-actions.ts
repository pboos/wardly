"use server";

import { revalidatePath } from "next/cache";
import { authenticatedAction } from "@/lib/auth/action";
import type { SessionIdentity } from "@/lib/auth/action-result";
import { prisma } from "@/lib/prisma";
import { parseTaskDate } from "@/lib/tasks/dates";

export async function updateTaskDates(
  identity: SessionIdentity | null,
  taskId: string,
  input: { dueDate?: string | null; hideUntilDate?: string | null },
) {
  return authenticatedAction(identity, async (user) => {
    const patch = {
      ...("dueDate" in input ? { due_date: parseTaskDate(input.dueDate, "Due date") } : {}),
      ...("hideUntilDate" in input ? { hide_until_date: parseTaskDate(input.hideUntilDate, "Hide until") } : {}),
    };
    if (Object.keys(patch).length === 0) return;
    const result = await prisma.task.updateMany({
      where: { id: taskId, ward_id: user.ward_id },
      data: { ...patch, updated_at: new Date() },
    });
    if (result.count === 0) throw new Error("Task not found.");
    revalidatePath("/tasks");
  });
}
