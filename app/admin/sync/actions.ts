"use server";

import { revalidatePath } from "next/cache";
import { authenticatedAction } from "@/lib/auth/action";
import type { SessionIdentity } from "@/lib/auth/action-result";
import { prisma } from "@/lib/prisma";
import { ActionError } from "@/lib/actions/action-error";
import { getServerTranslator } from "@/lib/i18n/server-translator";
import {
  matchMembers,
  memberData,
  parseIncoming,
  SyncInputError,
  type ResolvedPlan,
  type SyncDiff,
} from "./sync-model";
export type {
  IncomingMember,
  ExistingMember,
  FieldChanges,
  SyncDiff,
  ResolvedPlan,
} from "./sync-model";

type SyncTranslator = Awaited<
  ReturnType<typeof getServerTranslator<"admin.sync">>
>;

function syncInputMessage(error: unknown, t: SyncTranslator) {
  if (!(error instanceof SyncInputError)) return null;
  const message = t(`errors.${error.key}`, error.values);
  return error.row === undefined
    ? message
    : t("errors.row", { row: error.row, message });
}

function parseIncomingOrThrow(rawText: string, t: SyncTranslator) {
  try {
    return parseIncoming(rawText);
  } catch (error) {
    throw new ActionError(syncInputMessage(error, t) ?? t("errors.invalidList"));
  }
}

export async function parseSync(
  identity: SessionIdentity | null,
  rawText: string,
) {
  return authenticatedAction(
    identity,
    async (user): Promise<SyncDiff | { error: string }> => {
      const t = await getServerTranslator("admin.sync");
      let incoming;
      try {
        incoming = parseIncoming(rawText);
      } catch (error) {
        return { error: syncInputMessage(error, t) ?? t("errors.invalidList") };
      }
      const members = await prisma.member.findMany({
        where: { ward_id: user.ward_id },
      });
      return matchMembers(incoming, members);
    },
  );
}

export async function commitSync(
  identity: SessionIdentity | null,
  plan: ResolvedPlan,
) {
  return authenticatedAction(
    identity,
    async (
      user,
    ): Promise<{ added: number; moved: number; updated: number }> => {
      const t = await getServerTranslator("admin.sync");
      if (
        !plan ||
        !Array.isArray(plan.inserts) ||
        !Array.isArray(plan.updates) ||
        !Array.isArray(plan.moves)
      )
        throw new ActionError(t("errors.invalidPlan"));
      // Validate again at the server boundary, including uniqueness across all writes.
      const rows = [...plan.inserts, ...plan.updates];
      const normalized = rows.length
        ? parseIncomingOrThrow(JSON.stringify(rows), t)
        : [];
      const updateIds = plan.updates.map((row) => row.id);
      const ids = [...plan.moves, ...updateIds];
      if (
        ids.some((id) => typeof id !== "string" || !id) ||
        new Set(ids).size !== ids.length
      )
        throw new ActionError(t("errors.invalidIds"));
      const summary = await prisma.$transaction(async (tx) => {
        let moved = 0;
        for (const incoming of normalized.slice(0, plan.inserts.length)) {
          await tx.member.create({
            data: {
              ...memberData(incoming),
              ward_id: user.ward_id,
              is_baptized: incoming.isBaptized ?? false,
              is_moved_out: false,
            },
          });
        }
        for (const id of plan.moves) {
          const result = await tx.member.updateMany({
            where: { id, ward_id: user.ward_id, external_uuid: { not: null } },
            data: { is_moved_out: true, updated_at: new Date() },
          });
          if (result.count !== 1) throw new ActionError(t("errors.memberChanged"));
          moved += result.count;
        }
        for (const [index, update] of plan.updates.entries()) {
          const incoming = normalized[plan.inserts.length + index];
          const current = await tx.member.findFirst({
            where: {
              id: update.id,
              ward_id: user.ward_id,
              external_uuid: incoming.externalUuid,
            },
          });
          if (!current)
            throw new ActionError(t("errors.memberIdentityChanged"));
          if (current.is_moved_out) {
            await tx.member_tag_assignment.deleteMany({
              where: { member_id: current.id },
            });
          }
          const result = await tx.member.updateMany({
            where: {
              id: update.id,
              ward_id: user.ward_id,
              external_uuid: incoming.externalUuid,
            },
            data: {
              ...memberData(incoming),
              is_moved_out: false,
              updated_at: new Date(),
            },
          });
          if (result.count !== 1)
            throw new ActionError(t("errors.memberIdentityChanged"));
        }
        return {
          added: plan.inserts.length,
          moved,
          updated: plan.updates.length,
        };
      });
      revalidatePath("/members");
      revalidatePath("/callings");
      return summary;
    },
  );
}
