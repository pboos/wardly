"use server";

import { revalidateMemberViews } from "@/lib/members/revalidate";
import { authenticatedAction } from "@/lib/auth/action";
import type { SessionIdentity } from "@/lib/auth/action-result";
import { prisma } from "@/lib/prisma";
import { ActionError } from "@/lib/actions/action-error";
import { getServerTranslator } from "@/lib/i18n/server-translator";
import { TagInputError, validateTag } from "./tags";

export async function saveTag(
  identity: SessionIdentity | null,
  id: string | null,
  name: string,
  color: string,
  isDefaultExcluded: boolean,
) {
  return authenticatedAction(identity, async (user) => {
    const t = await getServerTranslator("members.errors");
    if (id !== null && (typeof id !== "string" || !id))
      throw new ActionError(t("invalidTagId"));
    if (typeof isDefaultExcluded !== "boolean")
      throw new ActionError(t("invalidExclusion"));
    let tag;
    try {
      tag = validateTag(name, color);
    } catch (error) {
      if (error instanceof TagInputError) throw new ActionError(t(error.key));
      throw error;
    }
    const data = { ...tag, is_default_excluded: isDefaultExcluded };
    try {
      if (id === null) {
        await prisma.member_tag.create({
          data: { ...data, ward_id: user.ward_id },
        });
      } else {
        const result = await prisma.member_tag.updateMany({
          where: { id, ward_id: user.ward_id },
          data: { ...data, updated_at: new Date() },
        });
        if (result.count !== 1) throw new ActionError(t("tagUnavailable"));
      }
    } catch (error) {
      if (
        error &&
        typeof error === "object" &&
        "code" in error &&
        error.code === "P2002"
      ) {
        throw new ActionError(t("duplicateName"));
      }
      throw error;
    }
    revalidateMemberViews();
  });
}

export async function deleteTag(identity: SessionIdentity | null, id: string) {
  return authenticatedAction(identity, async (user) => {
    const t = await getServerTranslator("members.errors");
    if (typeof id !== "string" || !id) throw new ActionError(t("invalidTagId"));
    const result = await prisma.member_tag.deleteMany({
      where: { id, ward_id: user.ward_id },
    });
    if (result.count !== 1) throw new ActionError(t("tagUnavailable"));
    revalidateMemberViews();
  });
}

export async function setMemberTag(
  identity: SessionIdentity | null,
  memberId: string,
  tagId: string,
  assigned: boolean,
) {
  return authenticatedAction(identity, async (user) => {
    const t = await getServerTranslator("members.errors");
    if (
      typeof memberId !== "string" ||
      typeof tagId !== "string" ||
      typeof assigned !== "boolean"
    ) {
      throw new ActionError(t("invalidAssignment"));
    }
    await prisma.$transaction(async (tx) => {
      const member = await tx.member.findFirst({
        where: { id: memberId, ward_id: user.ward_id },
      });
      const tag = await tx.member_tag.findFirst({
        where: { id: tagId, ward_id: user.ward_id },
      });
      if (!member || !tag) throw new ActionError(t("memberOrTagUnavailable"));
      if (assigned) {
        await tx.member_tag_assignment.upsert({
          where: { member_id_tag_id: { member_id: memberId, tag_id: tagId } },
          create: { member_id: memberId, tag_id: tagId },
          update: {},
        });
      } else {
        await tx.member_tag_assignment.deleteMany({
          where: { member_id: memberId, tag_id: tagId },
        });
      }
    });
    revalidateMemberViews();
  });
}
