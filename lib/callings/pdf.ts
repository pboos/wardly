import type { Report } from "./types";

type TextPiece = { x: number; width: number; text: string };
type Line = { y: number; height: number; pieces: TextPiece[] };

const reportLabels = {
  en: {
    heading: "Organizations and Callings",
    columns: ["Calling", "Name", "Sustained", "Set Apart"],
    count: /^Count:\s*(\d+)$/i,
    vacancy: /^Calling Vacant$/i,
    customLegend: /^\*+\s*custom callings?$/i,
    memberHeading: /\bMembers$/i,
  },
  de: {
    heading: "Organisationen und Berufungen",
    columns: ["Berufung", "Name", "Bestätigt", "Eingesetzt"],
    count: /^Anzahl:\s*(\d+)$/i,
    vacancy: /^Berufung offen$/i,
    customLegend: /^\*+\s*benutzerdefinierte Berufung(?:en)?$/i,
    memberHeading: /\bMitglieder$/i,
  },
} as const;

const months: Record<string, string> = {
  jan: "01",
  feb: "02",
  mar: "03",
  mär: "03",
  mrz: "03",
  apr: "04",
  may: "05",
  mai: "05",
  jun: "06",
  jul: "07",
  aug: "08",
  sep: "09",
  oct: "10",
  okt: "10",
  nov: "11",
  dec: "12",
  dez: "12",
};

function sustainedDate(text: string) {
  const namedDay = /^(\d{1,2})\.?\s+(\p{L}+)\.?\s+(\d{4})$/iu.exec(text);
  const namedMonth = /^(\p{L}+)\.?\s+(\d{1,2}),?\s+(\d{4})$/iu.exec(text);
  const dotted = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(text);
  const slash = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text);
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(text);
  const [, year, month, day] = namedDay
    ? ["", namedDay[3], months[namedDay[2].toLowerCase().slice(0, 3)], namedDay[1]]
    : namedMonth
      ? ["", namedMonth[3], months[namedMonth[1].toLowerCase().slice(0, 3)], namedMonth[2]]
      : dotted
        ? ["", dotted[3], dotted[2], dotted[1]]
        : slash
          ? ["", slash[3], slash[1], slash[2]]
          : (iso ?? []);

  if (!year || !month || !day) return null;
  const date = `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  const parsed = new Date(date);
  return Number.isFinite(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === date ? date : null;
}

function joinPieces(pieces: TextPiece[]) {
  let text = "";
  let end = 0;
  for (const piece of pieces) {
    if (text && piece.x - end > 1) text += " ";
    text += piece.text;
    end = piece.x + piece.width;
  }
  return text.replace(/\s+/g, " ").trim();
}

type Table = { kind: "callings"; columns: number[]; count: number } | { kind: "other" };
type TextItem = { str: string; transform: number[]; width: number; height: number };

function pageLines(items: (TextItem | object)[]) {
  const lines: Line[] = [];
  for (const item of items) {
    if (!("str" in item)) continue;
    const { str, transform, width, height } = item as TextItem;
    if (!str.trim()) continue;
    const [, , , , x, y] = transform;
    let line = lines.find((candidate) => Math.abs(candidate.y - y) <= 2);
    if (!line) {
      line = { y, height, pieces: [] };
      lines.push(line);
    }
    line.pieces.push({ x, width, text: str });
    line.height = Math.max(line.height, height);
  }
  for (const line of lines) line.pieces.sort((a, b) => a.x - b.x);
  return lines.sort((a, b) => b.y - a.y);
}

const reportErrors = {
  notPdf: "Choose a PDF of the Organizations and Callings report exported from LCR.",
  incomplete: "The PDF download is incomplete. Export the report from LCR again.",
  wrongReport: "Choose an English or German Organizations and Callings report from LCR.",
  passwordProtected: "The PDF is password protected. Export an unlocked report from LCR.",
  noRows: "The report contains no calling rows. Include callings when exporting the report from LCR.",
};
const pageReasons = {
  languageChanged: "The report title or language changed.",
  unitChanged: "The ward or branch header is missing or has changed.",
  pageNumbers: "The printed page numbers are missing or out of order.",
  countWithoutTable: "A printed count is missing its table.",
  countMismatch: "A calling table does not match its printed count.",
  missingCount: "A calling table is missing its printed count.",
  incompleteHeader: "The calling table header is missing its organisation or a required column.",
  missingTitleOrName: "A calling title or name is missing.",
  invalidSustained: "A calling has an invalid sustained date.",
  unreadable: "The PDF could not be read.",
};
export type ReportErrorKey = keyof typeof reportErrors;
export type PageReason = keyof typeof pageReasons;

/** Unusable report; `message` is English, the import dialog translates `key` (with `page` for page reasons). */
export class CallingReportError extends Error {
  readonly key: ReportErrorKey | PageReason;
  readonly page?: number;

  constructor(key: ReportErrorKey | PageReason, page?: number) {
    super(
      key in pageReasons
        ? `Page ${page} is incomplete or unreadable. ${pageReasons[key as PageReason]} Export the full Organizations and Callings report from LCR.`
        : reportErrors[key as ReportErrorKey],
    );
    this.name = "CallingReportError";
    this.key = key;
    this.page = page;
  }
}

function malformed(page: number, reason: PageReason): never {
  throw new CallingReportError(reason, page);
}

async function loadPdf() {
  if (typeof window === "undefined") return import("pdfjs-dist/legacy/build/pdf.mjs");
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).href;
  return pdfjs;
}

export async function readReport(data: Uint8Array): Promise<Report> {
  const decoder = new TextDecoder();
  if (!decoder.decode(data.subarray(0, 1024)).includes("%PDF-")) {
    throw new CallingReportError("notPdf");
  }
  if (!/%%EOF\s*$/.test(decoder.decode(data.subarray(-1024)))) {
    throw new CallingReportError("incomplete");
  }

  const pdfjs = await loadPdf();
  const task = pdfjs.getDocument({ data: new Uint8Array(data), stopAtErrors: true, useWasm: false });
  const rows: Report["rows"] = [];
  let language: Report["language"] | undefined;
  let unit: string | undefined;
  let organisation = "";
  let group = "";
  let table: Table | undefined;
  let pageNumber = 1;

  try {
    const document = await task.promise;
    for (; pageNumber <= document.numPages; pageNumber++) {
      const page = await document.getPage(pageNumber);
      const lines = pageLines((await page.getTextContent()).items);
      const [left, bottom, right, top] = page.view;
      const header = lines.filter((line) => line.y > top - 32);
      const pageLanguage = (["en", "de"] as const).find((code) =>
        header.some((line) => joinPieces(line.pieces) === reportLabels[code].heading),
      );
      if (!language && !pageLanguage) {
        throw new CallingReportError("wrongReport");
      }
      if (!pageLanguage || (language && pageLanguage !== language)) {
        malformed(pageNumber, "languageChanged");
      }
      language = pageLanguage;
      const labels = reportLabels[language];
      const pageUnit = header.map((line) => joinPieces(line.pieces)).find((text) => /\(\d+\)$/.test(text));
      if (!pageUnit || (unit && pageUnit !== unit)) {
        malformed(pageNumber, "unitChanged");
      }
      unit = pageUnit;
      const footerPage = lines
        .filter((line) => line.y < bottom + 32)
        .flatMap((line) => line.pieces)
        .find((piece) => piece.x > right * 0.8 && /^\d+$/.test(piece.text.trim()));
      if (Number(footerPage?.text) !== pageNumber) {
        malformed(pageNumber, "pageNumbers");
      }

      let firstBodyLine = true;
      for (const line of lines) {
        if (line.y > top - 32 || line.y < bottom + 32) continue;
        const text = joinPieces(line.pieces);
        const startsPage = firstBodyLine;
        firstBodyLine = false;
        const [first] = line.pieces;
        const label = first.text.trim();
        const count = labels.count.exec(text);

        if (count) {
          if (!table) malformed(pageNumber, "countWithoutTable");
          if (table.kind === "callings" && table.count !== Number(count[1])) {
            malformed(pageNumber, "countMismatch");
          }
          table = undefined;
          continue;
        }
        if (labels.customLegend.test(text)) continue;

        if (line.height > 8.8) {
          if (table?.kind === "callings") malformed(pageNumber, "missingCount");
          table = undefined;
          if (line.height > 10.5 && !labels.memberHeading.test(text)) {
            organisation = text;
            group = "";
          } else {
            group = text;
          }
          continue;
        }

        if (label === labels.columns[0]) {
          const columns = labels.columns.map(
            (caption) => line.pieces.find((piece) => piece.text.trim() === caption)?.x ?? -1,
          );
          if (!organisation || columns.some((x, i) => x < 0 || (i > 0 && x <= columns[i - 1]))) {
            malformed(pageNumber, "incompleteHeader");
          }
          if (table?.kind === "callings" && !startsPage) {
            malformed(pageNumber, "missingCount");
          }
          table = { kind: "callings", columns, count: table?.kind === "callings" ? table.count : 0 };
          continue;
        }
        if (label === "Name") {
          if (table?.kind === "callings") malformed(pageNumber, "missingCount");
          table = { kind: "other" };
          continue;
        }
        if (!table && first.x < left + 45) group = text;
        if (table?.kind !== "callings") continue;

        const [titleX, nameX, dateX, setApartX] = table.columns;
        const column = (from: number, to: number) =>
          joinPieces(line.pieces.filter(({ x }) => x >= from - 3 && x < to - 3));
        const title = column(titleX, nameX);
        const name = column(nameX, dateX);
        if (!title || !name) malformed(pageNumber, "missingTitleOrName");
        const vacant = labels.vacancy.test(name);
        const dateText = column(dateX, setApartX);
        const sustained = dateText ? sustainedDate(dateText) : null;
        if (dateText && (!sustained || vacant)) {
          malformed(pageNumber, "invalidSustained");
        }
        rows.push({ organisation, group, title, name: vacant ? null : name, sustained });
        table.count++;
      }
    }
    if (table?.kind === "callings") malformed(document.numPages, "missingCount");
  } catch (error) {
    if (error instanceof CallingReportError) throw error;
    if (error instanceof Error && error.name === "PasswordException") {
      throw new CallingReportError("passwordProtected");
    }
    malformed(pageNumber, "unreadable");
  } finally {
    await task.destroy().catch(() => {});
  }

  if (!language || !unit || !rows.length) {
    throw new CallingReportError("noRows");
  }
  return { rows, unit, language };
}
