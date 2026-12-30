"use server";

import { revalidatePath } from "next/cache";
import { authenticatedAction } from "@/lib/auth/action";
import type { SessionIdentity } from "@/lib/auth/action-result";
import { PlanError, savePlan } from "@/lib/callings/service";
import { getServerTranslator } from "@/lib/i18n/server-translator";
import type { Command } from "@/lib/callings/types";

export async function updatePlan(identity: SessionIdentity | null, revision: number, command: Command) {
  return authenticatedAction(identity, async (actor) => {
    try {
      const variantId = await savePlan(actor.ward_id, revision, command);
      revalidatePath("/callings");
      if (command.action === "task") {
        revalidatePath("/tasks");
        revalidatePath("/meetings/sunday/[date]", "page");
        revalidatePath("/meetings/sunday/[date]/leading", "page");
      }
      return { ok: true as const, variantId };
    } catch (error) {
      if (error instanceof PlanError) {
        const t = await getServerTranslator("callings.errors");
        return { ok: false as const, error: t(error.key) };
      }
      throw error;
    }
  });
}
