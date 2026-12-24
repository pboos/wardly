import { IconNotes, IconPray } from "@tabler/icons-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { positionLabel } from "@/lib/callings/catalog";
import { fullName, type BoardView } from "./board-view";

export function ReviewChanges({ data, edit }: { data: BoardView; edit: (id: string) => void }) {
  return (
    <>
      <DialogHeader className="pr-7">
        <DialogTitle>Review changes</DialogTitle>
        <DialogDescription>
          {data.changes.length
            ? "Select a member to review notes, create a task or reset a change."
            : "Select a calling on the chart to plan a call or release."}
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
                {kind === "call" ? "Calls" : "Releases"} · {entries.length}
              </h3>
              {entries.map(({ change, state }) => (
                <Button
                  key={change.id}
                  variant="ghost"
                  onClick={() => edit(change.id)}
                  className="h-auto min-h-11 w-full justify-between px-2 py-2 text-left whitespace-normal"
                >
                  <span className="min-w-0 wrap-anywhere">
                    {fullName(data.members.get(change.memberId))}
                    <span className="block text-xs font-normal text-muted-foreground">
                      {positionLabel(change.position)}
                    </span>
                  </span>
                  <span className="flex max-w-[43%] flex-wrap items-center justify-end gap-1 text-right text-xs">
                    {change.pray && (
                      <>
                        <IconPray aria-hidden /> Pray
                      </>
                    )}
                    {change.memo && <IconNotes aria-label="Memo" />}
                    {state !== "pending" && (
                      <Badge variant={state === "conflict" ? "destructive" : "secondary"}>
                        {state === "conflict" ? "Conflict" : "Fulfilled"}
                      </Badge>
                    )}
                    {change.task && <span className="w-full wrap-anywhere">{change.task.status}</span>}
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
