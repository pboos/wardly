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
      url: 'data:text/javascript,export async function getSessionUser() { return { id: "actor", ward_id: "ward" }; }',
    };
    return nextResolve(specifier, context);
  },
});

const directory = mkdtempSync(join(tmpdir(), "wardly-details-test-"));
process.env.DATABASE_URL = `file:${join(directory, "test.db")}`;
const sqlite = new Database(join(directory, "test.db"));
const migrations = new URL("../../prisma/migrations/", import.meta.url);
for (const name of readdirSync(migrations).filter((name) => /^\d/.test(name)).sort()) {
  sqlite.exec(readFileSync(new URL(`${name}/migration.sql`, migrations), "utf8"));
}
sqlite.close();
const { prisma } = await import("../prisma.ts");
const actions = await import("../../app/tasks/actions.ts");
const { createTask, changeTaskState, saveTaskEdit, reopenTask, deleteTask } =
  bindActionsForTest(actions, { userId: "actor", wardId: "ward" });
const { loadSundayMeetingTaskCandidates, addSuggestedTaskToMeeting } =
  await import("../sunday-meetings/tasks.ts");
const { markTaskWelcomed } = await import("../sunday-meetings/task-item-service.ts");
const candidates = async () => (await loadSundayMeetingTaskCandidates("ward")).flatMap(g => g.items);
const read = id => prisma.task.findUniqueOrThrow({ where: { id } });
const draft = task => ({
  title: task.title, memberId: task.member_id, description: null,
  assignedUserId: null, ownerUserId: null, state: task.state,
  dueDate: null, hideUntilDate: null, details: JSON.parse(task.details),
});

test("task details govern creation, editing, Sunday eligibility and completion", async t => {
  t.after(async () => {
    await prisma.$disconnect();
    rmSync(directory, { recursive: true, force: true });
  });
  await prisma.ward.createMany({ data: [{ id: "ward", name: "Ward" }, { id: "other", name: "Other" }] });
  for (const id of ["ward", "other"]) {
    await prisma.member.create({ data: {
      id, ward_id: id, first_name: "Mark", last_name: "Jones", gender: "m",
      is_baptized: true, birth_date: "2011-12-12",
    } });
  }
  await prisma.sunday_meeting.create({ data: {
    id: "meeting", ward_id: "ward", type: "sacrament", date: "2027-01-10",
  } });

  await t.test("a January priest ordination can be prepared in December, with eligibility rechecked on edits", async () => {
    const details = { kind: "priesthood_aaronic", office: "priest", ordinationYear: 2027, firstConferral: false };
    const input = { type: details.kind, memberId: "ward", details };
    await assert.rejects(createTask({ ...input, memberId: "other" }), /Invalid member/);
    await assert.rejects(createTask({ ...input, details: { ...details, ordinationYear: 2026 } }), /16/);
    await assert.rejects(createTask({ ...input, details: null }));
    await createTask(input);
    const task = await prisma.task.findFirstOrThrow({ where: { type: details.kind } });
    const invalid = { ...draft(task), details: { ...details, ordinationYear: 2026 }, state: "sustain" };
    await assert.rejects(saveTaskEdit(task.id, invalid), /16/);
    assert.equal((await read(task.id)).state, "todo");
    await saveTaskEdit(task.id, { ...invalid, details });
    assert.equal((await candidates()).find(c => c.id === task.id).itemType, "sustain");
    await assert.rejects(changeTaskState(task.id, "in_front_of_ward"));
  });

  await t.test("an adviser receives a ward vote while a youth leader only gets an announcement", async () => {
    const details = { kind: "calling", organisation: "aaronic_priesthood_quorums", quorum: "deacons", role: "president" };
    await createTask({ type: details.kind, memberId: "ward", details });
    const task = await prisma.task.findFirstOrThrow({ where: { type: "calling" } });
    await changeTaskState(task.id, "sustain");
    assert.equal((await candidates()).some(c => c.id === task.id), false);
    await changeTaskState(task.id, "announce");
    assert.equal((await candidates()).find(c => c.id === task.id).itemType, "priesthood_aaronic_inform");
    const adviser = { ...draft(task), title: "Adviser", state: "sustain", details: { ...details, role: "adviser" } };
    await saveTaskEdit(task.id, adviser);
    await assert.rejects(changeTaskState(task.id, "announce"));
    await addSuggestedTaskToMeeting("ward", "meeting", task.id);
    await assert.rejects(saveTaskEdit(task.id, { ...adviser, details }), /scheduled calling/);
    assert.equal((await read(task.id)).title, "Adviser");
  });

  await t.test("a move-in can start with just a name, then link a member without rewriting the welcome after completion", async () => {
    const details = { kind: "member_welcome", reason: "moved_in" };
    await createTask({ type: details.kind, title: "Mark", details });
    const task = await prisma.task.findFirstOrThrow({ where: { type: details.kind } });
    assert.equal((await candidates()).some(c => c.id === task.id), false);
    await saveTaskEdit(task.id, { ...draft(task), memberId: "ward", state: "welcome" });
    const id = await addSuggestedTaskToMeeting("ward", "meeting", task.id);
    assert.equal((await read(task.id)).state, "welcome");
    await assert.rejects(markTaskWelcomed("other", id));
    await markTaskWelcomed("ward", id);
    await markTaskWelcomed("ward", id);
    assert.equal((await read(task.id)).state, "done");
    const saved = await prisma.sunday_meeting_item.findUniqueOrThrow({ where: { id } });
    assert.equal(saved.person_name, "Mark Jones");
    assert.deepEqual(JSON.parse(saved.metadata), { welcomed: true, welcomeReason: "moved_in" });
    await reopenTask(task.id);
    assert.equal((await candidates()).some(c => c.id === task.id), false);
    await assert.rejects(addSuggestedTaskToMeeting("ward", "meeting", task.id));
    await deleteTask(task.id);
    assert.equal(await prisma.task.findUnique({ where: { id: task.id } }), null);
    const snapshot = await prisma.sunday_meeting_item.findUniqueOrThrow({ where: { id } });
    assert.equal(snapshot.task_id, null);
    assert.equal(snapshot.metadata, saved.metadata);
    assert.equal(snapshot.person_name, "Mark Jones");
  });
});
