import { Badge } from "@/components/ui/badge";
import { positionLabel } from "@/lib/callings/catalog";
import type { compareRoster } from "@/lib/callings/import";
import { status, withRoster } from "@/lib/callings/projection";
import type { Assignment, Board } from "@/lib/callings/types";
import { fullName } from "./board-view";

export function ImportChanges({
  board,
  rows,
  diff,
  skipped,
}: {
  board: Board;
  rows: Assignment[];
  diff: ReturnType<typeof compareRoster>;
  skipped: number;
}) {
  const members = new Map(board.members.map((m) => [m.id, m]));
  const next = withRoster(board, rows);
  const conflicts = next.variants.filter((v) => v.changes.some((c) => status(next, v, c) === "conflict"));
  return (
    <>
      <p>
        {diff.added.length} added · {diff.removed.length} removed · {diff.unchanged} unchanged · {skipped} skipped
      </p>
      <div className="min-h-24 divide-y overflow-y-auto overscroll-contain">
        {(["removed", "added"] as const).map((kind) =>
          diff[kind].map((row, i) => (
            <div className="flex items-center gap-3 py-2" key={kind + i}>
              <Badge variant="memberTag" data-color={kind === "added" ? "green" : "rose"}>
                {kind === "added" ? "Add" : "Remove"}
              </Badge>
              <div>
                <p className="font-medium">{row.memberId ? fullName(members.get(row.memberId)) : "Vacant"}</p>
                <p className="text-xs text-muted-foreground">
                  {positionLabel(row.position)}
                  {row.sustained && " · " + row.sustained}
                </p>
              </div>
            </div>
          )),
        )}
      </div>
      {conflicts.length > 0 && (
        <p className="text-destructive">
          Review conflicts after import in {conflicts.map((v) => v.name).join(", ")}.
        </p>
      )}
      <p className="text-sm text-muted-foreground">
        Check the unit above. Confirming replaces the current roster for every variant. Skipped rows are omitted.
        Planned changes and tasks remain.
      </p>
    </>
  );
}
