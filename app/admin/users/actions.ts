"use server";

import { revalidatePath } from "next/cache";
import { authenticatedAction } from "@/lib/auth/action";
import type { SessionIdentity } from "@/lib/auth/action-result";
import { prisma } from "@/lib/prisma";
import { getServerTranslator } from "@/lib/i18n/server-translator";
import {
  isValidEmailAddress,
  normalizeEmailAddress,
} from "@/lib/email-address";

export type WardUser = {
  id: string;
  email: string;
  name: string;
  is_self: boolean;
};

export async function addUser(
  identity: SessionIdentity | null,
  email: string,
  name: string,
) {
  return authenticatedAction(
    identity,
    async (user): Promise<{ ok: true } | { ok: false; error: string }> => {
      const t = await getServerTranslator("admin.users");
      const normalizedEmail = normalizeEmailAddress(email);
      const normalizedName = name.trim();

      if (!normalizedEmail || !normalizedName) {
        return { ok: false, error: t("fieldsRequired") };
      }

      if (!isValidEmailAddress(normalizedEmail)) {
        return { ok: false, error: t("invalidEmail") };
      }

      const existing = await prisma.user.findUnique({
        where: { email: normalizedEmail },
        select: { id: true },
      });
      if (existing) {
        return { ok: false, error: t("emailTaken") };
      }

      await prisma.user.create({
        data: {
          ward_id: user.ward_id,
          email: normalizedEmail,
          name: normalizedName,
        },
      });

      revalidatePath("/admin/users");
      return { ok: true };
    },
  );
}

export async function removeUser(
  identity: SessionIdentity | null,
  userIdToRemove: string,
  reassignToUserId: string,
) {
  return authenticatedAction(
    identity,
    async (user): Promise<{ ok: true } | { ok: false; error: string }> => {
      const t = await getServerTranslator("admin.users");
      if (userIdToRemove === user.id) {
        return { ok: false, error: t("cannotRemoveSelf") };
      }

      if (userIdToRemove === reassignToUserId) {
        return { ok: false, error: t("differentReassign") };
      }

      const [target, reassignTo] = await Promise.all([
        prisma.user.findUnique({
          where: { id: userIdToRemove },
          select: { ward_id: true },
        }),
        prisma.user.findUnique({
          where: { id: reassignToUserId },
          select: { ward_id: true },
        }),
      ]);

      if (!target || target.ward_id !== user.ward_id) {
        return { ok: false, error: t("userNotFound") };
      }
      if (!reassignTo || reassignTo.ward_id !== user.ward_id) {
        return { ok: false, error: t("reassignNotFound") };
      }

      await prisma.$transaction(async (tx) => {
        // Reassign everything owned by the removed user to the selected user.
        //
        // TODO: once the `task` table exists (see docs/DATABASE_SCHEMA.md §8),
        // reassign all of the removed user's tasks before deleting them. Example:
        //
        //   await tx.task.updateMany({
        //     where: {
        //       assigned_user_id: userIdToRemove,
        //       ward_id: user.ward_id,
        //     },
        //     data: {
        //       assigned_user_id: reassignToUserId,
        //       updated_at: new Date(),
        //     },
        //   });
        //
        // Add any future relations assigned to a user (e.g. agenda_item owners,
        // meeting organizers) here in the same transaction before the delete.

        await tx.user.delete({ where: { id: userIdToRemove } });
      });

      revalidatePath("/admin/users");
      return { ok: true };
    },
  );
}
