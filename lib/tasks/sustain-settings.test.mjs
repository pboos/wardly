import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { registerHooks } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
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
      url: 'data:text/javascript,export async function getSessionUser() { return { id: "actor", ward_id: "ward" }; }',
    };
    return nextResolve(specifier, context);
  },
});

const directory = mkdtempSync(join(tmpdir(), "wardly-sustain-settings-"));
const databasePath = join(directory, "test.db");
process.env.DATABASE_URL = `file:${databasePath}`;
const sqlite = new Database(databasePath);
const migrations = new URL("../../prisma/migrations/", import.meta.url);
for (const name of readdirSync(migrations).filter((name) => /^\d/.test(name)).sort()) {
  sqlite.exec(readFileSync(new URL(`${name}/migration.sql`, migrations), "utf8"));
}
sqlite.close();

const { prisma } = await import("../prisma.ts");
const { loadTaskTypes } = await import("./loader.ts");
const actions = await import("../../app/tasks/settings/actions.ts");
const { updateTaskType, updateTaskTypeSustainBy } = bindActionsForTest(actions, {
  userId: "actor",
  wardId: "ward",
});

const calling = "calling_aaronic";
const priesthood = "priesthood_aaronic";
const typeRowWhere = (type) => ({ ward_id_type: { ward_id: "ward", type } });
const audiences = async (wardId) => {
  const types = await loadTaskTypes(wardId);
  return [calling, priesthood].map(
    (type) => types.find((entry) => entry.type === type).configuration.sustainBy,
  );
};

test("sustaining settings persist per ward and task type", async (t) => {
  t.after(async () => {
    await prisma.$disconnect();
    rmSync(directory, { recursive: true, force: true });
  });

  await prisma.ward.createMany({ data: [
    { id: "ward", name: "Ward" },
    { id: "other", name: "Other ward" },
  ] });

  await t.test("an automatic type can override its audience without changing the other type or ward", async () => {
    assert.deepEqual(await audiences("ward"), ["quorum", "ward"]);
    await updateTaskTypeSustainBy(calling, "ward");
    assert.deepEqual(await audiences("ward"), ["ward", "ward"]);

    await updateTaskTypeSustainBy(priesthood, "quorum");
    await updateTaskTypeSustainBy(priesthood, "quorum");
    assert.deepEqual(await audiences("ward"), ["ward", "quorum"]);
    assert.deepEqual(await audiences("other"), ["quorum", "ward"]);
    assert.equal(await prisma.task_type.count(), 2);
    const callingRow = await prisma.task_type.findUniqueOrThrow({ where: typeRowWhere(calling) });
    assert.equal(callingRow.name, "Calling (Aaronic Priesthood)");
  });

  await t.test("an audience change preserves metadata and concurrent configuration edits", async () => {
    const where = typeRowWhere(priesthood);
    await prisma.task_type.update({
      where,
      data: {
        name: "Ward ordination",
        name_short: "WO",
        color: "#334455",
        enabled: false,
        configuration: JSON.stringify({
          sustainBy: "quorum",
          durationMinutes: 12,
          showTaskTitle: false,
          futureOption: { value: 7 },
        }),
      },
    });
    await updateTaskTypeSustainBy(priesthood, "ward");
    const saved = await prisma.task_type.findUniqueOrThrow({ where });
    assert.deepEqual([saved.name, saved.name_short, saved.color, saved.enabled],
      ["Ward ordination", "WO", "#334455", false]);
    assert.deepEqual(JSON.parse(saved.configuration), {
      sustainBy: "ward",
      durationMinutes: 12,
      showTaskTitle: false,
      futureOption: { value: 7 },
    });

    await Promise.all([
      updateTaskType(priesthood, { name: "Ordination", durationMinutes: 15 }),
      updateTaskTypeSustainBy(priesthood, "quorum"),
    ]);
    const edited = await prisma.task_type.findUniqueOrThrow({ where });
    assert.equal(edited.name, "Ordination");
    assert.deepEqual(JSON.parse(edited.configuration), {
      sustainBy: "quorum",
      durationMinutes: 15,
      showTaskTitle: false,
      futureOption: { value: 7 },
    });
  });

  await t.test("invalid choices, fixed types, custom lifecycles, and stale identities are rejected", async () => {
    await prisma.task_type_state.create({ data: {
      ward_id: "ward",
      task_type: priesthood,
      state: "sustain",
      label: "Custom vote",
    } });
    const before = await prisma.task_type.findMany({ orderBy: { type: "asc" } });

    for (const selection of ["stake", "", null]) {
      await assert.rejects(updateTaskTypeSustainBy(calling, selection), /Choose Quorum or Ward/);
    }
    for (const type of ["calling", "priesthood_aaronic_adult", "priesthood_melchizedek", "missing", priesthood]) {
      await assert.rejects(updateTaskTypeSustainBy(type, "ward"), /cannot be configured/);
    }
    const stale = await actions.updateTaskTypeSustainBy(
      { userId: "outsider", wardId: "other" }, calling, "quorum",
    );
    assert.deepEqual(stale, { ok: false, authError: "session_changed" });
    assert.deepEqual(await prisma.task_type.findMany({ orderBy: { type: "asc" } }), before);
  });
});
