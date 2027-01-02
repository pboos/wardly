import { Fragment, type CSSProperties } from "react";
import { IconPlus } from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Assignment } from "@/lib/callings/types";
import { cn } from "@/lib/utils";
import type { BoardView, Panel } from "./board-view";
import { CallingRow } from "./calling-row";
import { useCallingLabels } from "./use-calling-labels";
import styles from "./organisation-chart.module.css";

export type ChartProps = {
  data: BoardView;
  today: string;
  variant: boolean;
  pending: boolean;
  selected?: Assignment;
  open: (panel: Panel) => void;
};

export function OrganisationCard({
  card,
  data,
  today,
  variant,
  pending,
  open,
  selected,
}: ChartProps & { card: BoardView["cards"][number] }) {
  const t = useTranslations("callings");
  const labels = useCallingLabels();
  const { organisation, color, groups } = card;
  const label = labels.organisation(organisation);
  const bishopric = organisation === "bishopric";
  return (
    <Card
      data-org={organisation}
      role="group"
      aria-label={label}
      className={cn(styles.card, "gap-0 overflow-visible py-0 ring-0")}
      style={{ "--org": color } as CSSProperties}
    >
      <CardHeader
        className={cn(
          "min-h-[42px] content-center items-center bg-(--header) px-3 py-1",
          !bishopric && "sticky top-0 z-10",
        )}
      >
        <CardTitle className="text-[15px] font-semibold tracking-tight wrap-anywhere">
          <h2>{labels.heading(organisation)}</h2>
        </CardTitle>
        {variant && (
          <CardAction className="row-span-1 self-center">
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={t("chart.addIn", { organisation: label })}
              disabled={pending}
              onClick={() => open({ view: "add", organisation })}
            >
              <IconPlus />
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent
        className={cn("grid min-w-0 grid-cols-1 gap-1.5 p-1.5", bishopric && "@min-[39rem]:grid-cols-3")}
      >
        {groups.map(({ value, label, placement, age, rows }) => (
          <Fragment key={value}>
            {label && (
              <h3 className="col-span-full flex items-center gap-2 px-1 pt-2 text-[13px] font-semibold first:pt-0.5">
                <span className="min-w-0 wrap-anywhere">{labels.section(placement)}</span>
                <span className={cn(styles.divider, "h-px flex-1")} />
                {age && <span className="text-xs font-normal text-muted-foreground">{t("ageRange", age)}</span>}
              </h3>
            )}
            {rows.map((row, index) => (
              <CallingRow
                key={row.change?.id ?? index}
                selected={row === selected}
                row={row}
                today={today}
                data={data}
                open={open}
              />
            ))}
          </Fragment>
        ))}
      </CardContent>
    </Card>
  );
}
