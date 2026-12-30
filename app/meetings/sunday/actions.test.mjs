import { migrateTestDatabase } from "../../../lib/actions/migrate-test-db.mjs";
import { bindActionsForTest } from "@/lib/actions/test-support.mjs";
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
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
        url: 'data:text/javascript,export async function getSessionUser() { return { id: "test-user", ward_id: "sunday-ward", locale: globalThis.sundayTestLocale ?? null }; }',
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
let actions;

before(async () => {
  directory = mkdtempSync(join(tmpdir(), "wardly-sunday-actions-"));
  previousDatabaseUrl = process.env.DATABASE_URL;
  process.env.DATABASE_URL = `file:${join(directory, "test.db")}`;
  const db = new Database(join(directory, "test.db"));
  migrateTestDatabase(db);
  db.close();
  ({ prisma } = await import("../../../lib/prisma.ts"));
  actions = bindActionsForTest(await import("./actions.ts"), {
    userId: "test-user",
    wardId: "sunday-ward",
  });
  await prisma.ward.create({ data: { id: "sunday-ward", name: "Sunday ward", time_zone: "UTC" } });
});

after(async () => {
  await prisma?.$disconnect();
  if (previousDatabaseUrl === undefined) delete process.env.DATABASE_URL;
  else process.env.DATABASE_URL = previousDatabaseUrl;
  rmSync(directory, { recursive: true, force: true });
});

test("Sunday meeting errors use the user's UI language", async () => {
  const { withTranslatedErrors } = await import("./translate-error.ts");
  const notFound = () =>
    withTranslatedErrors(async () => {
      throw Object.assign(new Error("No record found"), { code: "P2025" });
    });
  const badZone = () =>
    actions.updateSundayMeetingWardSettings({ contentLocale: "en", timeZone: "Nowhere/Zone" });
  try {
    await assert.rejects(actions.deleteSundayAgendaItem("missing"), { message: "Agenda item not found." });
    await assert.rejects(badZone(), { message: "Ward time zone must be a valid IANA time zone." });
    await assert.rejects(notFound(), { message: "This item no longer exists. Refresh the page." });
    globalThis.sundayTestLocale = "de";
    await assert.rejects(actions.deleteSundayAgendaItem("missing"), {
      message: "Tagesordnungspunkt nicht gefunden.",
    });
    await assert.rejects(badZone(), {
      message: "Die Zeitzone der Gemeinde muss eine gültige IANA-Zeitzone sein.",
    });
    await assert.rejects(notFound(), {
      message: "Dieser Eintrag existiert nicht mehr. Lade die Seite neu.",
    });
  } finally {
    delete globalThis.sundayTestLocale;
  }
});
