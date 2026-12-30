import assert from "node:assert/strict"
import test from "node:test"

import { readReport } from "./pdf.ts"

function line(x, y, text, size = 8) {
  const literal = text.replace(/[\\()]/g, "\\$&")
  return `BT /F1 ${size} Tf 1 0 0 1 ${x} ${y} Tm (${literal}) Tj ET\n`
}

function tableRow(y, ...cells) {
  return cells.map((text, column) => line([35, 290, 425, 510][column], y, text)).join("")
}

function makePdf(...pages) {
  const pageIds = pages.map((_, i) => 4 + 2 * i)
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Count ${pages.length} /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] >>`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    ...pages.flatMap((stream, i) => [
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${pageIds[i] + 1} 0 R >>`,
      `<< /Length ${stream.length} >>\nstream\n${stream}endstream`,
    ]),
  ]

  let pdf = "%PDF-1.4\n"
  const offsets = objects.map((object, i) => {
    const offset = pdf.length
    pdf += `${i + 1} 0 obj\n${object}\nendobj\n`
    return String(offset).padStart(10, "0") + " 00000 n \n"
  })
  const xref = pdf.length
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.join("")}`
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return Buffer.from(pdf, "latin1")
}

function reportPage(number, body, {
  heading = "Organizations and Callings",
  unit = "Sample Ward (100001)",
} = {}) {
  return line(28, 775, heading, 9) +
    line(430, 781, unit, 9) +
    line(430, 768, "Sample Stake (100002)", 9) +
    body +
    line(579, 10, String(number), 9)
}

function englishHeader(y) {
  return tableRow(y, "Calling", "Name", "Sustained", "Set Apart")
}

function englishCallingTable({ date = "29 Feb 2024", count = 1, title = "Chair", name = "Example, Avery" } = {}) {
  return line(34, 745, "Elders Quorum", 12) +
    englishHeader(728) +
    tableRow(708, title, name, date, "1 Mar 2024") +
    (count == null ? "" : line(34, 690, `Count: ${count}`))
}

test("imports calling tables across pages and skips member and organisation tables", async () => {
  const first = line(34, 745, "Young Women", 12) +
    line(34, 725, "Class Members", 9.4) +
    tableRow(707, "Name", "Age", "Birth Date", "Email") +
    tableRow(690, "Example, Tatum", "17") +
    line(34, 670, "Count: 1") +
    line(34, 650, "Class Presidency") +
    englishHeader(633) +
    tableRow(610, "* Activity Adviser", "Example, Avery", "29 Feb 2024", "1 Mar 2024")
  const second = englishHeader(755) +
    tableRow(733, "Secretary", "Calling Vacant") +
    line(34, 710, "* custom calling") +
    line(34, 692, "Count: 2") +
    tableRow(672, "Name", "Assignment") +
    tableRow(654, "Example, Cameron", "Testing") +
    line(34, 636, "Count: 1")

  assert.deepEqual(await readReport(makePdf(reportPage(1, first), reportPage(2, second))), {
    language: "en",
    unit: "Sample Ward (100001)",
    rows: [
      { organisation: "Young Women", group: "Class Presidency", title: "* Activity Adviser", name: "Example, Avery", sustained: "2024-02-29" },
      { organisation: "Young Women", group: "Class Presidency", title: "Secretary", name: null, sustained: null },
    ],
  })
})

test("preserves German titles, group and displayed names and converts German dates", async () => {
  const body = line(34, 745, "Ältestenkollegium", 12) +
    line(34, 725, "Präsidentschaft", 9.4) +
    tableRow(708, "Berufung", "Name", "Bestätigt", "Eingesetzt") +
    tableRow(690, "Präsident", "Beispiel, Alex", "7 Mär 2025") +
    tableRow(670, "Sekretär", "Berufung offen") +
    line(34, 650, "Anzahl: 2")

  assert.deepEqual(await readReport(makePdf(reportPage(1, body, {
    heading: "Organisationen und Berufungen",
    unit: "Musterzweig (100003)",
  }))), {
    language: "de",
    unit: "Musterzweig (100003)",
    rows: [
      { organisation: "Ältestenkollegium", group: "Präsidentschaft", title: "Präsident", name: "Beispiel, Alex", sustained: "2025-03-07" },
      { organisation: "Ältestenkollegium", group: "Präsidentschaft", title: "Sekretär", name: null, sustained: null },
    ],
  })
})

test("rejects invalid files, truncated downloads and reports of the wrong type", async () => {
  await assert.rejects(readReport(new Uint8Array([1, 2, 3])), /Choose a PDF/)
  const valid = makePdf(reportPage(1, englishCallingTable()))
  await assert.rejects(readReport(valid.subarray(0, -6)), /download is incomplete/)
  await assert.rejects(readReport(makePdf(reportPage(1, "", { heading: "Member List" }))), /Organizations and Callings report/)
  await assert.rejects(readReport(makePdf(reportPage(1, ""))), /contains no calling rows/)
})

test("rejects missing or mixed pages, incomplete tables and malformed data", async () => {
  await assert.rejects(readReport(makePdf(reportPage(2, englishCallingTable()))), /printed page numbers/)
  await assert.rejects(readReport(makePdf(
    reportPage(1, englishCallingTable()),
    reportPage(2, "", { unit: "Different Ward (100004)" }),
  )), /ward or branch header/)
  await assert.rejects(readReport(makePdf(reportPage(1, englishCallingTable({ count: null })))), /missing its printed count/)
  await assert.rejects(readReport(makePdf(reportPage(1, englishCallingTable({ count: 2 })))), /does not match its printed count/)
  await assert.rejects(readReport(makePdf(reportPage(1, englishCallingTable({ name: "" })))), /title or name is missing/)
  await assert.rejects(readReport(makePdf(reportPage(1, englishCallingTable({ date: "29 Feb 2025" })))), /invalid sustained date/)
})

test("report errors carry a message key and page for translation", async () => {
  await assert.rejects(readReport(new Uint8Array([1, 2, 3])), { key: "notPdf", page: undefined })
  await assert.rejects(readReport(makePdf(reportPage(2, englishCallingTable()))), { key: "pageNumbers", page: 1 })
})
