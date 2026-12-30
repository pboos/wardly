"use server";

import { revalidateMemberViews } from "@/lib/members/revalidate";
import { authenticatedAction } from "@/lib/auth/action";
import type { SessionIdentity } from "@/lib/auth/action-result";
import { prisma } from "@/lib/prisma";
import { ActionError } from "@/lib/actions/action-error";
import { getServerTranslator } from "@/lib/i18n/server-translator";

function validateIds(value: unknown, limit: number, message: string): string[] {
  if (
    !Array.isArray(value) ||
    !value.length ||
    value.length > limit ||
    value.some((id) => typeof id !== "string" || !id.trim() || id.length > 100)
  ) {
    throw new ActionError(message);
  }
  return [...new Set(value)];
}

export async function bulkUpdateMemberTags(
  identity: SessionIdentity | null,
  memberIds: string[],
  tagIds: string[],
  operation: "add" | "remove",
) {
  return authenticatedAction(identity, async (user) => {
    const t = await getServerTranslator("members.errors");
    const members = validateIds(memberIds, 2000, t("invalidSelection"));
    const tags = validateIds(tagIds, 50, t("invalidSelection"));
    if (operation !== "add" && operation !== "remove")
      throw new ActionError(t("invalidOperation"));

    await prisma.$transaction(
      async (tx) => {
        const memberCount = await tx.member.count({
          where: { id: { in: members }, ward_id: user.ward_id },
        });
        const tagCount = await tx.member_tag.count({
          where: { id: { in: tags }, ward_id: user.ward_id },
        });
        if (memberCount !== members.length || tagCount !== tags.length) {
          throw new ActionError(t("someUnavailable"));
        }
        // Bound SQL parameter counts while keeping every batch in one transaction.
        for (let offset = 0; offset < members.length; offset += 100) {
          const batch = members.slice(offset, offset + 100);
          const where = { member_id: { in: batch }, tag_id: { in: tags } };
          if (operation === "remove") {
            await tx.member_tag_assignment.deleteMany({ where });
          } else {
            const existing = await tx.member_tag_assignment.findMany({
              where,
              select: { member_id: true, tag_id: true },
            });
            const assigned = new Set(
              existing.map((row) =>
                JSON.stringify([row.member_id, row.tag_id]),
              ),
            );
            const missing = batch.flatMap((member_id) =>
              tags
                .filter(
                  (tag_id) =>
                    !assigned.has(JSON.stringify([member_id, tag_id])),
                )
                .map((tag_id) => ({ member_id, tag_id })),
            );
            for (let index = 0; index < missing.length; index += 100) {
              await tx.member_tag_assignment.createMany({
                data: missing.slice(index, index + 100),
              });
            }
          }
        }
      },
      { timeout: 30_000 },
    );
    revalidateMemberViews();
  });
}
