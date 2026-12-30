import { migrateTestDatabase } from "../../../lib/actions/migrate-test-db.mjs";
import { bindActionsForTest } from "@/lib/actions/test-support.mjs";
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { randomUUID } from "node:crypto";
import { registerHooks } from "node:module";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "@/lib/auth/dal")
      return {
        shortCircuit: true,
        url: 'data:text/javascript,export async function getSessionUser() { return { id: "test-user", ward_id: "leadership-ward", locale: globalThis.leadershipTestLocale ?? null }; }',
      };
    if (specifier === "next/cache")
      return { shortCircuit: true, url: "data:text/javascript,export function revalidatePath() {}" };
    if (specifier === "next/headers")
      return {
        shortCircuit: true,
        url: `data:text/javascript,${encodeURIComponent(
          "export async function headers() { return new Headers(); } export async function cookies() { return { get() { return undefined; } }; }",
        )}`,
      };
    return nextResolve(specifier, context);
  },
});

let directory;
let previousDatabaseUrl;
let prisma;
let changeLeadershipMeeting;

before(async () => {
  directory = mkdtempSync(join(tmpdir(), "wardly-leadership-actions-"));
  previousDatabaseUrl = process.env.DATABASE_URL;
  process.env.DATABASE_URL = `file:${join(directory, "test.db")}`;
  const db = new Database(join(directory, "test.db"));
  migrateTestDatabase(db);
  db.close();
  ({ prisma } = await import("../../../lib/prisma.ts"));
  ({ changeLeadershipMeeting } = bindActionsForTest(await import("./actions.ts"), {
    userId: "test-user",
    wardId: "leadership-ward",
  }));
  await prisma.ward.create({ data: { id: "leadership-ward", name: "Leadership ward", time_zone: "UTC" } });
});

after(async () => {
  await prisma?.$disconnect();
  if (previousDatabaseUrl === undefined) delete process.env.DATABASE_URL;
  else process.env.DATABASE_URL = previousDatabaseUrl;
  rmSync(directory, { recursive: true, force: true });
});

test("leadership meeting errors use the user's UI language", async () => {
  const { withTranslatedErrors } = await import("./translate-error.ts");
  const missingItem = { kind: "assign", itemId: "missing", assignment: { kind: "unassigned" } };
  const blankItem = { kind: "assign", itemId: " ", assignment: { kind: "unassigned" } };
  const notFound = () => withTranslatedErrors(async () => {
    throw Object.assign(new Error("No record found"), { code: "P2025" });
  });
  try {
    await assert.rejects(changeLeadershipMeeting(missingItem), { message: "Agenda item not found." });
    await assert.rejects(notFound(), { message: "This item no longer exists. Refresh the page." });
    globalThis.leadershipTestLocale = "de";
    await assert.rejects(changeLeadershipMeeting(missingItem), { message: "Tagesordnungspunkt nicht gefunden." });
    await assert.rejects(changeLeadershipMeeting(blankItem), {
      message: "Gib Text mit höchstens 200 Zeichen ein.",
    });
    await assert.rejects(notFound(), { message: "Dieser Eintrag existiert nicht mehr. Lade die Seite neu." });
  } finally {
    delete globalThis.leadershipTestLocale;
  }
});

test("an added suggestion is stored in the adding user's UI language", async () => {
  try {
    await changeLeadershipMeeting({
      kind: "initialize",
      meetingKind: "bishopric",
      anchorDate: new Date().toISOString().slice(0, 10),
      schedule: { version: 1, kind: "weeks", interval: 1, weekday: 0 },
      startTime: "09:00",
      targetMinutes: 60,
    });
    const meeting = await prisma.leadership_meeting.findFirstOrThrow({
      where: { series: { ward_id: "leadership-ward", kind: "bishopric" } },
      orderBy: { date: "asc" },
    });
    globalThis.leadershipTestLocale = "de";
    await changeLeadershipMeeting({
      kind: "add-suggestion",
      meetingId: meeting.id,
      requestId: randomUUID(),
      suggestionKey: "prayer",
    });
    const item = await prisma.meeting_agenda_item.findFirstOrThrow({
      where: { meeting_id: meeting.id },
    });
    assert.equal(item.title, "Gebet");
    assert.match(item.instructions, /^Bitte jemanden, ein Gebet zu sprechen\./);
    assert.match(item.instructions, /Empfohlener Rhythmus: Jede Sitzung/);
    assert.match(item.instructions, /\[Allgemeines Handbuch 29\.6\]\(.*lang=deu\)/);
  } finally {
    delete globalThis.leadershipTestLocale;
  }
});
