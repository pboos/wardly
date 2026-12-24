import { useState } from "react";
import { IconExternalLink } from "@tabler/icons-react";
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
import { readReport } from "@/lib/callings/pdf";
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
      if (file.size > 10 * 1024 * 1024)
        throw new Error("Choose an LCR report under 10 MB. Try exporting Callings alone.");
      const pdf = await readReport(new Uint8Array(await file.arrayBuffer()));
      const matches = matchReport(pdf, board.members);
      if (!matches.some((m) => m.source.name))
        throw new Error("No filled callings found. Print the entire unit and include Callings.");
      setReport({ unit: pdf.unit, matches, revision: board.revision });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not read this PDF. Export the full report from LCR.");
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
            {!report ? "Import current callings" : review ? "Review changes" : "Match ward members"}
          </DialogTitle>
          <DialogDescription>
            {report ? (
              <>
                Report for <strong>{report.unit}</strong> · Import into <strong>{board.ward}</strong>
              </>
            ) : (
              "Use the English or German Organizations and Callings report. The PDF stays in your browser."
            )}
          </DialogDescription>
        </DialogHeader>
        {!report ? (
          <>
            <ol className="flex list-decimal flex-col gap-2 pl-5">
              <li>
                <a
                  className="font-medium text-primary underline underline-offset-4"
                  href="https://lcr.churchofjesuschrist.org/mlt/orgs?lang=eng"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Open Organizations in LCR <IconExternalLink className="inline size-4" />
                </a>{" "}
                and select <strong>Print</strong>.
              </li>
              <li>
                Select your entire unit and check <strong>Callings</strong>. Members is optional. Wardly uses your
                existing member directory.
              </li>
              <li>Save all pages as a PDF and choose the file below.</li>
            </ol>
            <Field>
              <FieldLabel htmlFor="report">LCR report</FieldLabel>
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
            {reading && <p role="status">Reading callings…</p>}
            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
          </>
        ) : stale ? (
          <Alert variant="destructive">
            <AlertDescription>
              Callings changed during review. Reopen the import to compare the latest assignments.
            </AlertDescription>
          </Alert>
        ) : review ? (
          <>
            <ImportChanges diff={diff} board={board} rows={rows} skipped={skipped} />
            <DialogFooter>
              <Button variant="outline" disabled={pending} onClick={() => setReview(false)}>
                Back to matches
              </Button>
              <Button disabled={pending || !changed} onClick={() => save(rows)}>
                {pending
                  ? "Saving…"
                  : !changed
                    ? "No changes"
                    : board.current.length
                      ? "Confirm overwrite"
                      : "Confirm import"}
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <p className="text-sm" role="status">
              {matches.length} positions · {assigned} matched · {unresolved} unresolved · {skipped} skipped
            </p>
            <MatchList
              matches={matches}
              members={board.members}
              update={(index, match) =>
                setReport({ ...report, matches: matches.map((old, i) => (i === index ? match : old)) })
              }
            />
            {!assigned && !unresolved && <p role="alert">Match at least one member before saving.</p>}
            <DialogFooter>
              <Button variant="outline" onClick={() => setReport(undefined)}>
                Choose another file
              </Button>
              <Button disabled={!!unresolved || !assigned} onClick={() => setReview(true)}>
                Review changes
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
