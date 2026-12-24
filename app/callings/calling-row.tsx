import { IconLock, IconNotes, IconPray } from "@tabler/icons-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { positionLabel } from "@/lib/callings/catalog";
import { cn } from "@/lib/utils";
import { fullName, tenure, type BoardView, type Panel, type Row } from "./board-view";

export function CallingRow({
  row,
  data,
  today,
  open,
  selected,
}: {
  selected: boolean;
  row: Row;
  data: BoardView;
  today: string;
  open?: (panel: Panel) => void;
}) {
  const { position, memberId, change, sustained, mirrored } = row;
  const assignments = memberId ? data.serving.get(memberId) : null;
  const age = sustained && tenure(sustained, today);
  const name = memberId ? fullName(data.members.get(memberId)) : "Vacant";
  const release = change?.kind === "release";
  const content = (
    <>
      <span className="min-w-0 flex-1 wrap-anywhere">
        <span className={cn("block text-xs font-normal", !change && "text-muted-foreground")}>
          {mirrored ? "President (bishop)" : positionLabel(position)}
        </span>
        <span className={cn(!memberId && "text-muted-foreground italic", release && "line-through")}>{name}</span>
        {assignments && assignments.length > 1 && !release && (
          <Badge variant="secondary" className="ml-1" title={assignments.map(positionLabel).join(", ")}>
            ×{assignments.length}
          </Badge>
        )}
      </span>
      {mirrored && <IconLock aria-label="Follows the bishop" className="size-4" />}
      {change && (
        <span className="flex max-w-[44%] flex-wrap items-center justify-end gap-1 text-xs">
          {change.memo && <IconNotes aria-label="Memo" className="size-4" />}
          {change.pray && <IconPray aria-label="Pray" className="size-4" />}
          {release ? "Release" : "Call"}
          {change.task && <span className="w-full text-right wrap-anywhere">{change.task.status}</span>}
        </span>
      )}
      {age && !change && (
        <Badge
          variant="memberTag"
          data-color={age.color}
          className="tabular-nums"
          title={`Sustained ${sustained}`}
        >
          {age.text}
        </Badge>
      )}
    </>
  );

  const props = {
    className: cn(
      "flex h-auto min-h-11 w-full items-center gap-2 rounded-md px-2 py-1.5 text-left font-medium whitespace-normal",
      selected && "bg-accent ring-1 ring-inset ring-primary",
      change && "member-tag",
    ),
    "data-color": release ? "rose" : "blue",
  };
  return open && !mirrored ? (
    <Button
      {...props}
      variant="ghost"
      aria-pressed={selected}
      onClick={() => open(change ? { view: "edit", id: change.id } : { view: "members", assignment: row })}
    >
      {content}
    </Button>
  ) : (
    <div {...props}>{content}</div>
  );
}
