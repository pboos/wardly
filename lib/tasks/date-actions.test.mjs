import assert from "node:assert/strict";
import test from "node:test";
import { registerHooks } from "node:module";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { bindActionsForTest } from "../actions/test-support.mjs";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/cache") return { shortCircuit: true, url: "data:text/javascript,export function revalidatePath() {}" };
    if (specifier === "@/lib/auth/dal") return {
      shortCircuit: true,
      url: 'data:text/javascript,export async function getSessionUser() { return globalThis.dateTestActor; }',
    };
    return nextResolve(specifier, context);
  },
});
const directory = mkdtempSync(join(tmpdir(), "wardly-dates-test-"));
process.env.DATABASE_URL = `file:${join(directory, "test.db")}`;
const sqlite = new Database(join(directory, "test.db"));
const migrations = new URL("../../prisma/migrations/", import.meta.url);
for (const name of readdirSync(migrations).filter((name) => /^\d/.test(name)).sort()) {
  sqlite.exec(readFileSync(new URL(`${name}/migration.sql`, migrations), "utf8"));
}
sqlite.close();
const { prisma } = await import("../prisma.ts");
const actions = await import("../../app/tasks/date-actions.ts");
const identity = { userId: "actor", wardId: "ward" };
const { updateTaskDates } = bindActionsForTest(actions, identity);
const stored = () => prisma.task.findUniqueOrThrow({ where: { id: "task" } });

test("date edits persist, clear, preserve omitted fields, and enforce validation and ward ownership", async () => {
  try {
    await prisma.ward.createMany({ data: [{ id: "ward", name: "Ward" }, { id: "other", name: "Other" }] });
    await prisma.task.createMany({ data: [
      { id: "task", ward_id: "ward", type: "todo" },
      { id: "foreign", ward_id: "other", type: "todo" },
    ] });
    globalThis.dateTestActor = { id: "actor", ward_id: "ward" };
    assert.equal((await stored()).hide_until_date, null);
    await updateTaskDates("task", { dueDate: "2026-12-08", hideUntilDate: "2026-12-06" });
    assert.equal((await stored()).due_date, "2026-12-08");
    await updateTaskDates("task", { dueDate: "2026-12-09" });
    assert.equal((await stored()).hide_until_date, "2026-12-06");
    await updateTaskDates("task", { hideUntilDate: null });
    assert.equal((await stored()).due_date, "2026-12-09");
    assert.equal((await stored()).hide_until_date, null);
    for (const invalid of ["2026-02-30", "2w", 123, undefined]) {
      await assert.rejects(updateTaskDates("task", { dueDate: null, hideUntilDate: invalid }), /Hide until/);
      assert.equal((await stored()).due_date, "2026-12-09");
    }
    for (const id of ["foreign", "missing"]) {
      await assert.rejects(updateTaskDates(id, { dueDate: null }), /Task not found/);
    }
    await updateTaskDates("task", { dueDate: null });
    assert.equal((await stored()).due_date, null);
    globalThis.dateTestActor = null;
    assert.deepEqual(await actions.updateTaskDates(identity, "task", { dueDate: "2026-12-12" }), { ok: false, authError: "unauthenticated" });
    assert.equal((await stored()).due_date, null);
  } finally {
    await prisma.$disconnect();
    rmSync(directory, { recursive: true, force: true });
    delete globalThis.dateTestActor;
  }
});
