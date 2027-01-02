import { IconLock, IconNotes, IconPray } from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { callingTaskStatus } from "@/lib/callings/task-status";
import { useFormatDate } from "@/components/use-format-date";
import { cn } from "@/lib/utils";
import { fullName, tenure, type BoardView, type Panel, type Row } from "./board-view";
import { useCallingLabels } from "./use-calling-labels";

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
  const t = useTranslations("callings");
  const tRoot = useTranslations();
  const { calendar } = useFormatDate();
  const labels = useCallingLabels();
  const { position, memberId, change, sustained, mirrored } = row;
  const assignments = memberId ? data.serving.get(memberId) : null;
  const age = sustained && tenure(sustained, today);
  const name = memberId ? fullName(data.members.get(memberId), t("unknownMember")) : t("vacant");
  const release = change?.kind === "release";
  const content = (
    <>
      <span className="min-w-0 flex-1 wrap-anywhere">
        <span className={cn("block text-xs font-normal", !change && "text-muted-foreground")}>
          {mirrored ? labels.priestsPresident.short : labels.short(position)}
        </span>
        <span className={cn(!memberId && "text-muted-foreground italic", release && "line-through")}>{name}</span>
        {assignments && assignments.length > 1 && !release && (
          <Badge variant="secondary" className="ml-1" title={assignments.map(labels.position).join(", ")}>
            ×{assignments.length}
          </Badge>
        )}
      </span>
      {mirrored && <IconLock aria-label={t("row.followsBishop")} className="size-4" />}
      {change && (
        <span className="flex max-w-[44%] flex-wrap items-center justify-end gap-1 text-xs">
          {change.memo && <IconNotes aria-label={t("memo")} className="size-4" />}
          {change.pray && <IconPray aria-label={t("pray")} className="size-4" />}
          {release ? t("status.release") : t("status.call")}
          {row.state === "conflict" && <Badge variant="destructive">{t("status.conflict")}</Badge>}
          {row.state === "fulfilled" && <Badge variant="secondary">{t("status.fulfilled")}</Badge>}
          {change.task && <span className="w-full text-right wrap-anywhere">{callingTaskStatus(change.task, tRoot)}</span>}
        </span>
      )}
      {age && !change && (
        <Badge
          variant="memberTag"
          data-color={age.color}
          className="self-end tabular-nums"
          title={t("row.sustainedOn", { date: calendar(sustained ?? "") })}
        >
          {age.years
            ? t("row.tenureYears", { years: age.years, months: age.months })
            : t("row.tenureMonths", { months: age.months })}
        </Badge>
      )}
    </>
  );

  const props = {
    className: cn(
      "flex h-auto min-h-[53px] scroll-mt-16 w-full min-w-0 items-center gap-1.5 rounded-md border px-2 py-1.5 text-left font-medium whitespace-normal",
      !change && "border-foreground/8 bg-card",
      !memberId && "border-dashed border-foreground/25 bg-card/65",
      selected && "bg-accent ring-1 ring-inset ring-primary",
      change && "member-tag border-current/15",
    ),
    title: mirrored ? labels.priestsPresident.full : labels.position(position),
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
