import { migrateTestDatabase } from "../../lib/actions/migrate-test-db.mjs";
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
        url: 'data:text/javascript,export async function getSessionUser() { return { id: "test-user", ward_id: "callings-ward", locale: globalThis.callingsTestLocale ?? null }; }',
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

test("plan errors use the user's UI language", async () => {
  const directory = mkdtempSync(join(tmpdir(), "wardly-callings-actions-"));
  process.env.DATABASE_URL = `file:${join(directory, "test.db")}`;
  const db = new Database(join(directory, "test.db"));
  migrateTestDatabase(db);
  db.close();
  const { prisma } = await import("../../lib/prisma.ts");
  const { updatePlan } = bindActionsForTest(await import("./actions.ts"), {
    userId: "test-user",
    wardId: "callings-ward",
  });
  try {
    await prisma.ward.create({ data: { id: "callings-ward", name: "Callings ward", time_zone: "UTC" } });
    const command = { action: "variant", name: "Plan", year: 2000 };
    assert.deepEqual(await updatePlan(99, command), {
      ok: false,
      error: "Another leader updated callings. Refresh to review the latest changes.",
    });
    globalThis.callingsTestLocale = "de";
    assert.deepEqual(await updatePlan(99, command), {
      ok: false,
      error: "Jemand anderes hat die Berufungen geändert. Lade neu, um die neuesten Änderungen zu prüfen.",
    });
    assert.deepEqual(await updatePlan(0, command), { ok: false, error: "Wähle dieses oder nächstes Jahr." });
  } finally {
    delete globalThis.callingsTestLocale;
    await prisma.$disconnect();
    rmSync(directory, { recursive: true, force: true });
  }
});