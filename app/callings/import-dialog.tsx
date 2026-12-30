import { useState } from "react";
import { IconExternalLink } from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { compareRoster, matchReport, matchedRows, type Match } from "@/lib/callings/import";
import { CallingReportError, readReport } from "@/lib/callings/pdf";
import type { Assignment, Board } from "@/lib/callings/types";
import { MatchList } from "./match-list";
import { ImportChanges } from "./import-changes";

export function ImportDialog({
  board,
  pending,
  save,
  close,
}: {
  board: Board;
  pending: boolean;
  save: (rows: Assignment[]) => Promise<boolean>;
  close: () => void;
}) {
  const t = useTranslations("callings.import");
  const [reading, setReading] = useState(false);
  const [error, setError] = useState("");
  const [report, setReport] = useState<{ unit: string; matches: Match[]; revision: number }>();
  const [review, setReview] = useState(false);
  const matches = report?.matches ?? [];
  const unresolved = matches.filter((m) => m.source.name && !m.memberId && !m.skipped).length;
  const skipped = matches.filter((m) => m.skipped).length;
  const rows = matchedRows(matches);
  const diff = compareRoster(board.current, rows);
  const changed = diff.added.length + diff.removed.length;
  const assigned = rows.filter((r) => r.memberId).length;
  const stale = report && board.revision !== report.revision;

  async function openFile(file: File) {
    setReading(true);
    setError("");
    try {
      if (file.size > 10 * 1024 * 1024) {
        setError(t("tooLarge"));
        return;
      }
      const pdf = await readReport(new Uint8Array(await file.arrayBuffer()));
      const matches = matchReport(pdf, board.members);
      if (!matches.some((m) => m.source.name)) {
        setError(t("noFilledCallings"));
        return;
      }
      setReport({ unit: pdf.unit, matches, revision: board.revision });
    } catch (e) {
      setError(
        !(e instanceof CallingReportError)
          ? t("unreadable")
          : e.page === undefined
            ? t(`errors.${e.key}`)
            : t("malformed", { page: e.page, reason: t(`errors.${e.key}`) }),
      );
    } finally {
      setReading(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !pending && close()}>
      <DialogContent
        showCloseButton={!pending}
        className="flex max-h-[92dvh] flex-col gap-4 overflow-y-auto p-4 wrap-anywhere sm:max-w-2xl sm:p-6"
      >
        <DialogHeader className="pr-6">
          <DialogTitle>
            {!report ? t("title") : review ? t("reviewTitle") : t("matchTitle")}
          </DialogTitle>
          <DialogDescription>
            {report ? (
              t.rich("target", {
                unit: report.unit,
                ward: board.ward,
                strong: (chunks) => <strong>{chunks}</strong>,
              })
            ) : (
              t("description")
            )}
          </DialogDescription>
        </DialogHeader>
        {!report ? (
          <>
            <ol className="flex list-decimal flex-col gap-2 pl-5">
              <li>
                {t.rich("stepOpen", {
                  link: (chunks) => (
                    <a
                      className="font-medium text-primary underline underline-offset-4"
                      href="https://lcr.churchofjesuschrist.org/mlt/orgs?lang=eng"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {chunks} <IconExternalLink className="inline size-4" />
                    </a>
                  ),
                  strong: (chunks) => <strong>{chunks}</strong>,
                })}
              </li>
              <li>{t.rich("stepSelect", { strong: (chunks) => <strong>{chunks}</strong> })}</li>
              <li>{t("stepSave")}</li>
            </ol>
            <Field>
              <FieldLabel htmlFor="report">{t("file")}</FieldLabel>
              <Input
                id="report"
                type="file"
                accept="application/pdf,.pdf"
                disabled={reading}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) void openFile(file);
                }}
              />
            </Field>
            {reading && <p role="status">{t("reading")}</p>}
            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
          </>
        ) : stale ? (
          <Alert variant="destructive">
            <AlertDescription>
              {t("stale")}
            </AlertDescription>
          </Alert>
        ) : review ? (
          <>
            <ImportChanges diff={diff} board={board} rows={rows} skipped={skipped} />
            <DialogFooter>
              <Button variant="outline" disabled={pending} onClick={() => setReview(false)}>
                {t("backToMatches")}
              </Button>
              <Button disabled={pending || !changed} onClick={() => save(rows)}>
                {pending
                  ? t("saving")
                  : !changed
                    ? t("noChanges")
                    : board.current.length
                      ? t("confirmOverwrite")
                      : t("confirmImport")}
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <p className="text-sm" role="status">
              {t("matchSummary", { positions: matches.length, assigned, unresolved, skipped })}
            </p>
            <MatchList
              matches={matches}
              members={board.members}
              update={(index, match) =>
                setReport({ ...report, matches: matches.map((old, i) => (i === index ? match : old)) })
              }
            />
            {!assigned && !unresolved && <p role="alert">{t("matchOne")}</p>}
            <DialogFooter>
              <Button variant="outline" onClick={() => setReport(undefined)}>
                {t("chooseAnother")}
              </Button>
              <Button disabled={!!unresolved || !assigned} onClick={() => setReview(true)}>
                {t("reviewTitle")}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
