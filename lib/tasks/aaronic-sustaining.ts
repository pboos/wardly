import type { Prisma } from "@/generated/prisma/client";
import { isAaronicLeader, withAaronicSustaining, type AaronicSustaining } from "./calling-details";
import { patchTaskConfiguration } from "./task-configuration";
import { parseTaskDetails } from "./details";
import { loadTaskTypes } from "./loader";
import { findTaskType } from "./utils";

export async function setAaronicSustaining(
  tx: Prisma.TransactionClient,
  wardId: string,
  setting: AaronicSustaining,
) {
  if (setting !== "quorum" && setting !== "ward") throw new Error("Choose where to sustain quorum leaders.");
  const calling = findTaskType(await loadTaskTypes(wardId, tx), "calling");
  if (!calling) throw new Error("Calling task type not found.");
  if ((calling.configuration.aaronicSustaining ?? "quorum") === setting) return;

  const { type, name, name_short, color, enabled } = calling;
  const existing = await tx.task_type.findUnique({
    where: { ward_id_type: { ward_id: wardId, type } },
    select: { configuration: true },
  });
  const configuration = patchTaskConfiguration(existing?.configuration, { aaronicSustaining: setting });
  await tx.task_type.upsert({
    where: { ward_id_type: { ward_id: wardId, type } },
    create: { ward_id: wardId, type, name, name_short, color, enabled, configuration },
    update: { configuration, updated_at: new Date() },
  });

  // Keep the original workflow for scheduled votes and announcements, and
  // for callings already past the vote. Neither should need another vote.
  const vote = calling.states.findIndex(s => s.state === "sustain" || s.sunday_meeting_item_type === "sustain");
  if (vote < 0) return;
  const pending = await tx.task.findMany({
    where: {
      ward_id: wardId, type, completed_at: null, details: { not: null },
      state: { in: calling.states.slice(0, vote + 1).map(s => s.state) },
      sunday_meeting_item: { none: {} },
    },
    select: { id: true, details: true },
  });
  for (const task of pending) {
    const details = parseTaskDetails(type, task.details);
    if (details?.kind !== "calling" || !isAaronicLeader(details)) continue;
    const next = withAaronicSustaining(details, setting);
    if (next.wardSustaining === details.wardSustaining) continue;
    await tx.task.update({
      where: { id: task.id },
      data: { details: JSON.stringify(next), updated_at: new Date() },
    });
  }
}
