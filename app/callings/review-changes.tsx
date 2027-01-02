import { IconNotes, IconPray } from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { callingTaskStatus } from "@/lib/callings/task-status";
import { fullName, type BoardView } from "./board-view";
import { useCallingLabels } from "./use-calling-labels";

export function ReviewChanges({ data, edit }: { data: BoardView; edit: (id: string) => void }) {
  const t = useTranslations("callings");
  const tRoot = useTranslations();
  const labels = useCallingLabels();
  return (
    <>
      <DialogHeader className="pr-7">
        <DialogTitle>{t("review.title")}</DialogTitle>
        <DialogDescription>
          {data.changes.length
            ? t("review.description")
            : t("review.empty")}
        </DialogDescription>
      </DialogHeader>
      <div className="overflow-y-auto overscroll-contain">
        {(["call", "release"] as const).map((kind) => {
          const entries = data.changes.filter(({ change }) => change.kind === kind);
          return (
            <section key={kind}>
              <h3
                className="member-tag sticky top-0 px-2 py-1.5 text-xs font-medium"
                data-color={kind === "call" ? "blue" : "rose"}
              >
                {t(kind === "call" ? "review.calls" : "review.releases", { count: entries.length })}
              </h3>
              {entries.map(({ change, state }) => (
                <Button
                  key={change.id}
                  variant="ghost"
                  onClick={() => edit(change.id)}
                  className="h-auto min-h-11 w-full justify-between px-2 py-2 text-left whitespace-normal"
                >
                  <span className="min-w-0 wrap-anywhere">
                    {fullName(data.members.get(change.memberId), t("unknownMember"))}
                    <span className="block text-xs font-normal text-muted-foreground">
                      {labels.position(change.position)}
                    </span>
                  </span>
                  <span className="flex max-w-[43%] flex-wrap items-center justify-end gap-1 text-right text-xs">
                    {change.pray && (
                      <>
                        <IconPray aria-hidden /> {t("pray")}
                      </>
                    )}
                    {change.memo && <IconNotes aria-label={t("memo")} />}
                    {state !== "pending" && (
                      <Badge variant={state === "conflict" ? "destructive" : "secondary"}>
                        {state === "conflict" ? t("status.conflict") : t("status.fulfilled")}
                      </Badge>
                    )}
                    {change.task && <span className="w-full wrap-anywhere">{callingTaskStatus(change.task, tRoot)}</span>}
                  </span>
                </Button>
              ))}
            </section>
          );
        })}
      </div>
    </>
  );
}
