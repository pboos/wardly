import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { useFormatDate } from "@/components/use-format-date";
import type { compareRoster } from "@/lib/callings/import";
import { status, withRoster } from "@/lib/callings/projection";
import type { Assignment, Board } from "@/lib/callings/types";
import { fullName } from "./board-view";
import { useCallingLabels } from "./use-calling-labels";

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
  const t = useTranslations("callings");
  const labels = useCallingLabels();
  const { calendar } = useFormatDate();
  const members = new Map(board.members.map((m) => [m.id, m]));
  const next = withRoster(board, rows);
  const conflicts = next.variants.filter((v) => v.changes.some((c) => status(next, v, c) === "conflict"));
  return (
    <>
      <p>
        {t("importChanges.summary", {
          added: diff.added.length,
          removed: diff.removed.length,
          unchanged: diff.unchanged,
          skipped,
        })}
      </p>
      <div className="min-h-24 divide-y overflow-y-auto overscroll-contain">
        {(["removed", "added"] as const).map((kind) =>
          diff[kind].map((row, i) => (
            <div className="flex items-center gap-3 py-2" key={kind + i}>
              <Badge variant="memberTag" data-color={kind === "added" ? "green" : "rose"}>
                {kind === "added" ? t("importChanges.add") : t("importChanges.remove")}
              </Badge>
              <div>
                <p className="font-medium">{row.memberId ? fullName(members.get(row.memberId), t("unknownMember")) : t("vacant")}</p>
                <p className="text-xs text-muted-foreground">
                  {labels.position(row.position)}
                  {row.sustained && " · " + calendar(row.sustained)}
                </p>
              </div>
            </div>
          )),
        )}
      </div>
      {conflicts.length > 0 && (
        <p className="text-destructive">
          {t("importChanges.conflicts", { variants: conflicts.map((v) => v.name).join(", ") })}
        </p>
      )}
      <p className="text-sm text-muted-foreground">
        {t("importChanges.note")}
      </p>
    </>
  );
}
