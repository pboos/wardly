import type { Prisma } from "@/generated/prisma/client";
import { withRoster } from "./projection";
import type { Assignment, Board } from "./types";

export async function reconcileReleases(
  tx: Prisma.TransactionClient,
  wardId: string,
  board: Board,
  rows: Assignment[],
) {
  const next = withRoster(board, rows);
  for (const replaced of [true, false]) {
    const ids = next.variants.flatMap((v) =>
      v.changes.filter((c) => c.kind === "release" && c.replaced === replaced).map((c) => c.id),
    );
    if (ids.length)
      await tx.calling_change.updateMany({
        where: { ward_id: wardId, id: { in: ids }, replaced: !replaced },
        data: { replaced, updated_at: new Date() },
      });
  }
}
