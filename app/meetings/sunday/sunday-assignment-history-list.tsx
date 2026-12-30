import { useTranslations } from "next-intl";
import { useFormatDate } from "@/components/use-format-date";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  buildSundayAssignmentHistoryRows,
  type SundayAssignmentKind,
} from "@/lib/sunday-meetings/history";
import type { SundayMeetingMemberHistory } from "@/lib/sunday-meetings/types";

export function SundayAssignmentHistoryList({
  members,
  kind,
  includeNeverAssigned,
  today,
}: {
  members: SundayMeetingMemberHistory[];
  kind: SundayAssignmentKind;
  includeNeverAssigned: boolean;
  today: string;
}) {
  const rows = buildSundayAssignmentHistoryRows(
    members,
    kind,
    includeNeverAssigned,
  );
  const t = useTranslations("sundayMeetings.history");
  const { calendar } = useFormatDate();
  const title = kind === "prayer" ? t("prayers") : t("talks");

  return (
    <section aria-label={title} className="flex min-w-0 flex-col gap-3">
      <h2 className="font-medium">
        {kind === "prayer"
          ? t("prayersCount", { count: rows.length })
          : t("talksCount", { count: rows.length })}
      </h2>
      {rows.length ? (
        <ol className="flex flex-col divide-y">
          {rows.map((row) => (
            <li
              key={row.id}
              className="flex flex-wrap items-center justify-between gap-2 py-3"
            >
              <span className="min-w-0 break-words [overflow-wrap:anywhere]">
                {row.name}
              </span>
              <span className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                {row.latest ? (
                  <>
                    <time dateTime={row.latest.date}>
                      {calendar(row.latest.date, "short")}
                    </time>
                    {row.latest.date >= today && (
                      <Badge variant="secondary">{t("upcoming")}</Badge>
                    )}
                  </>
                ) : (
                  t("neverRecorded")
                )}
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <Alert>
          <AlertTitle>{t("emptyTitle")}</AlertTitle>
          <AlertDescription>
              {includeNeverAssigned
                ? t("emptyAll")
                : kind === "prayer"
                  ? t("emptyPrayers")
                  : t("emptyTalks")}
          </AlertDescription>
        </Alert>
      )}
    </section>
  );
}
