import { migrateTestDatabase } from "../../../lib/actions/migrate-test-db.mjs";
import { bindActionsForTest } from "@/lib/actions/test-support.mjs";
import assert from "node:assert/strict";
import test from "node:test";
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

test("leadership meeting errors use the user's UI language", async () => {
  const directory = mkdtempSync(join(tmpdir(), "wardly-leadership-actions-"));
  process.env.DATABASE_URL = `file:${join(directory, "test.db")}`;
  const db = new Database(join(directory, "test.db"));
  migrateTestDatabase(db);
  db.close();
  const { prisma } = await import("../../../lib/prisma.ts");
  const { withTranslatedErrors } = await import("./translate-error.ts");
  const { changeLeadershipMeeting } = bindActionsForTest(await import("./actions.ts"), {
    userId: "test-user",
    wardId: "leadership-ward",
  });
  const missingItem = { kind: "assign", itemId: "missing", assignment: { kind: "unassigned" } };
  const blankItem = { kind: "assign", itemId: " ", assignment: { kind: "unassigned" } };
  const notFound = () => withTranslatedErrors(async () => {
    throw Object.assign(new Error("No record found"), { code: "P2025" });
  });
  try {
    await prisma.ward.create({ data: { id: "leadership-ward", name: "Leadership ward", time_zone: "UTC" } });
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
    await prisma.$disconnect();
    rmSync(directory, { recursive: true, force: true });
  }
});
