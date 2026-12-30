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
    if (specifier === "next/cache") return {
      shortCircuit: true,
      url: "data:text/javascript,export function revalidatePath() {}",
    };
    if (specifier === "@/lib/auth/dal") return {
      shortCircuit: true,
      url: 'data:text/javascript,export async function getSessionUser() { return globalThis.starTestActor; }',
    };
    return nextResolve(specifier, context);
  },
});

const directory = mkdtempSync(join(tmpdir(), "wardly-stars-test-"));
process.env.DATABASE_URL = `file:${join(directory, "test.db")}`;
const sqlite = new Database(join(directory, "test.db"));
const migrations = new URL("../../prisma/migrations/", import.meta.url);
for (const name of readdirSync(migrations).filter((name) => /^\d/.test(name)).sort()) {
  sqlite.exec(readFileSync(new URL(`${name}/migration.sql`, migrations), "utf8"));
}
sqlite.close();
const { prisma } = await import("../prisma.ts");
const actions = await import("../../app/tasks/star-actions.ts");
const aliceIdentity = { userId: "alice", wardId: "ward" };
const alice = bindActionsForTest(actions, aliceIdentity);
const bob = bindActionsForTest(actions, { userId: "bob", wardId: "ward" });
const starsFor = (userId) => prisma.task.findMany({
  where: { ward_id: "ward" },
  include: { stars: { where: { user_id: userId }, select: { user_id: true } } },
});

test("stars are personal, idempotent, authenticated, ward scoped, retained, and cascading", async () => {
  try {
    await prisma.ward.createMany({ data: [{ id: "ward", name: "Ward" }, { id: "other", name: "Other" }] });
    await prisma.user.createMany({ data: [
      { id: "alice", ward_id: "ward", name: "Alice", email: "alice@example.test" },
      { id: "bob", ward_id: "ward", name: "Bob", email: "bob@example.test" },
    ] });
    await prisma.task.createMany({ data: [
      { id: "task", ward_id: "ward", type: "todo" },
      { id: "foreign", ward_id: "other", type: "todo" },
    ] });
    globalThis.starTestActor = { id: "alice", ward_id: "ward" };
    await alice.setTaskStarred("task", true);
    await alice.setTaskStarred("task", true);
    assert.equal(await prisma.task_star.count(), 1);
    assert.equal((await starsFor("alice"))[0].stars.length, 1);
    assert.equal((await starsFor("bob"))[0].stars.length, 0);
    for (const id of ["missing", "foreign"]) {
      await assert.rejects(alice.setTaskStarred(id, true), /Task not found/);
      await assert.rejects(alice.setTaskStarred(id, false), /Task not found/);
    }
    for (const args of [["", true], [null, true], ["task", "true"]]) {
      await assert.rejects(alice.setTaskStarred(...args), /task star is invalid/);
    }
    assert.deepEqual(await actions.setTaskStarred({ userId: "bob", wardId: "ward" }, "task", false),
      { ok: false, authError: "session_changed" });
    globalThis.starTestActor = null;
    assert.deepEqual(await actions.setTaskStarred(aliceIdentity, "task", false),
      { ok: false, authError: "unauthenticated" });
    assert.equal(await prisma.task_star.count(), 1);

    globalThis.starTestActor = { id: "bob", ward_id: "ward" };
    await bob.setTaskStarred("task", true);
    await bob.setTaskStarred("task", false);
    await bob.setTaskStarred("task", false);
    assert.equal(await prisma.task_star.count(), 1);
    await prisma.task.update({ where: { id: "task" }, data: { completed_at: "2026-12-04" } });
    await prisma.task.update({ where: { id: "task" }, data: { completed_at: null } });
    assert.equal((await starsFor("alice"))[0].stars.length, 1);
    await bob.setTaskStarred("task", true);
    await prisma.user.delete({ where: { id: "alice" } });
    assert.deepEqual((await prisma.task_star.findMany()).map(star => star.user_id), ["bob"]);
    await prisma.task.delete({ where: { id: "task" } });
    assert.equal(await prisma.task_star.count(), 0);
  } finally {
    await prisma.$disconnect();
    rmSync(directory, { recursive: true, force: true });
    delete globalThis.starTestActor;
  }
});
