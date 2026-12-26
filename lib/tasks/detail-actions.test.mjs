import assert from "node:assert/strict";
import test from "node:test";
import { registerHooks } from "node:module";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { changedTaskFields } from "./edit.ts";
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
  if (name === "20261223120000_task_details") {
    sqlite.exec(`
      INSERT INTO ward (id, name) VALUES ('ward', 'Ward');
      INSERT INTO task (id, ward_id, type, state, title, due_date)
        VALUES ('migrated', 'ward', 'priesthood_aaronic_adult', 'todo', 'Alex Example', '2027-01-03');
    `);
  }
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
  await prisma.ward.create({ data: { id: "other", name: "Other" } });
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
    const task = await prisma.task.findFirstOrThrow({ where: { type: details.kind, member_id: "ward" } });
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

  await t.test("a calling can start with just an organisation and use a manual title for the Sunday vote", async () => {
    const other = { kind: "calling", organisation: "other" };
    await createTask({ type: "calling", memberId: "ward", details: other });
    const task = await prisma.task.findFirstOrThrow({ where: { type: "calling", title: null } });
    assert.deepEqual(JSON.parse(task.details), other);
    const details = { kind: "calling", organisation: "aaronic_priesthood_quorums" };
    const title = "Adviser to all Aaronic Priesthood quorums";
    await saveTaskEdit(task.id, { details, title, state: "sustain" });
    const candidate = (await candidates()).find(c => c.id === task.id);
    assert.equal(candidate.itemType, "sustain");
    assert.equal(candidate.title, title);
    assert.deepEqual(candidate.details, details);
    await addSuggestedTaskToMeeting("ward", "meeting", task.id);
    const { loadSundayMeeting } = await import("../sunday-meetings/loaders.ts");
    const { buildLeadingScript } = await import("../sunday-meetings/leading-script.ts");
    const meeting = await loadSundayMeeting("ward", "meeting");
    const script = buildLeadingScript({ meeting, contentLocale: "en", hymns: [] });
    const rows = script.sections.flatMap(s => s.blocks).flatMap(b => b.paragraphs)
      .filter(p => p.kind === "list").flatMap(p => p.rows);
    assert.ok(rows.some(row => row.map(span => span.text).join("") === "Mark Jones: " + title));
    await saveTaskEdit(task.id, { details: { ...details, role: "adviser" } });
    assert.equal((await read(task.id)).title, title);
    await saveTaskEdit(task.id, { details: other, title: null });
    assert.equal((await read(task.id)).title, null);
  });

  await t.test("a move-in can start with just a name, then link a member without rewriting the welcome after completion", async () => {
    const details = { kind: "member_welcome", reason: "moved_in" };
    await createTask({ type: details.kind, title: "Mark", details });
    const task = await prisma.task.findFirstOrThrow({ where: { type: details.kind } });
    assert.equal((await candidates()).some(c => c.id === task.id), false);
    await saveTaskEdit(task.id, { ...draft(task), memberId: "ward", state: "welcome" });
    const id = await addSuggestedTaskToMeeting("ward", "meeting", task.id);
    const openEditor = draft(await read(task.id));
    assert.equal(openEditor.state, "welcome");
    await assert.rejects(markTaskWelcomed("other", id, "meeting"));
    await markTaskWelcomed("ward", id, "meeting");
    await markTaskWelcomed("ward", id, "meeting");
    assert.equal((await read(task.id)).state, "done");
    const completed = await read(task.id);
    const patch = changedTaskFields(openEditor, {
      ...openEditor, details: { ...openEditor.details }, description: "Follow up next week",
    });
    assert.deepEqual(patch, { description: "Follow up next week" });
    await saveTaskEdit(task.id, patch);
    const edited = await read(task.id);
    assert.equal(edited.description, "Follow up next week");
    assert.equal(edited.state, "done");
    assert.equal(edited.completed_at, completed.completed_at);
    assert.equal(edited.member_id, "ward");
    assert.equal(edited.title, null);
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

  await t.test("a migrated title-only ordination can be edited until the member is linked", async () => {
    const task = await read("migrated");
    const details = JSON.parse(task.details);
    await assert.rejects(createTask({ type: task.type, title: task.title, details }), /Select a member/);
    await saveTaskEdit(task.id, { ...draft(task), dueDate: "2027-01-10" });
    const updated = await read(task.id);
    assert.equal(updated.title, "Alex Example");
    assert.equal(updated.due_date, "2027-01-10");
    assert.equal(updated.member_id, null);
    assert.deepEqual(JSON.parse(updated.details), details);
    await saveTaskEdit(task.id, { memberId: "ward" });
    await assert.rejects(saveTaskEdit(task.id, { memberId: null }), /Select a member/);
  });

  const priest = { kind: "priesthood_aaronic", office: "priest", ordinationYear: 2027, firstConferral: true };
  async function ordinationWithBirthDateChange(id, schedule) {
    await prisma.member.create({ data: {
      id, ward_id: "ward", first_name: "Alex", last_name: id, gender: "m", is_baptized: true,
    } });
    await createTask({ type: priest.kind, memberId: id, details: priest });
    const task = await prisma.task.findFirstOrThrow({ where: { member_id: id } });
    if (schedule) {
      await changeTaskState(task.id, "sustain");
      await addSuggestedTaskToMeeting("ward", "meeting", task.id);
    }
    await prisma.member.update({ where: { id }, data: { birth_date: "2012-12-15" } });
    return task;
  }

  await t.test("a corrected birth date prevents entering Sustain through the status picker", async () => {
    const task = await ordinationWithBirthDateChange("picker", false);
    await assert.rejects(changeTaskState(task.id, "sustain"), /16/);
    assert.equal((await read(task.id)).state, "todo");
  });

  await t.test("a corrected birth date removes candidates and replaces a scheduled vote with a warning", async () => {
    const { loadSundayMeeting } = await import("../sunday-meetings/loaders.ts");
    const { buildLeadingScript } = await import("../sunday-meetings/leading-script.ts");
    const task = await ordinationWithBirthDateChange("scheduled", true);
    assert.equal((await candidates()).some(c => c.id === task.id), false);
    await prisma.sunday_meeting.create({ data: {
      id: "later", ward_id: "ward", type: "sacrament", date: "2027-01-17",
    } });
    await assert.rejects(addSuggestedTaskToMeeting("ward", "later", task.id), /not currently suggested/);
    const meeting = await loadSundayMeeting("ward", "meeting");
    const item = meeting.items.find(x => x.taskId === task.id);
    assert.equal(item.task.ordinationIneligible, true);
    for (const contentLocale of ["en", "de"]) {
      const script = buildLeadingScript({ meeting, contentLocale, hymns: [] });
      const block = script.sections.flatMap(s => s.blocks).find(b => b.id === item.id);
      const text = block.paragraphs.flatMap(p => p.spans).map(s => s.text).join("");
      assert.match(text, /Check the office|Amt und Ordinierungsjahr/);
      assert.doesNotMatch(text, /ordained|ordiniert/);
    }
    await saveTaskEdit(task.id, { details: { ...priest, ordinationYear: 2028 } });
    assert.equal((await candidates()).some(c => c.id === task.id), true);
    const corrected = await loadSundayMeeting("ward", "meeting");
    assert.ok(!corrected.items.find(x => x.taskId === task.id).task.ordinationIneligible);
  });

  await t.test("the unit setting switches pending youth votes without changing scheduled or later steps", async () => {
    const settings = await import("../../app/tasks/settings/actions.ts");
    const { updateAaronicSustaining, updateTaskType } =
      bindActionsForTest(settings, { userId: "actor", wardId: "ward" });
    const { loadTaskTypes } = await import("./loader.ts");
    const { buildQuorumScripts } = await import("./quorum-scripts.ts");
    const definition = async ward => (await loadTaskTypes(ward)).find(t => t.type === "calling");
    const details = { kind: "calling", organisation: "aaronic_priesthood_quorums", quorum: "teachers", role: "president" };
    async function leader(title) {
      await createTask({ type: "calling", memberId: "ward", title, details });
      const task = await prisma.task.findFirstOrThrow({ where: { title } });
      await changeTaskState(task.id, "sustain");
      return task.id;
    }
    const agenda = async id => (await candidates()).find(c => c.id === id)?.itemType;
    async function scripts(id) {
      const task = await read(id);
      return buildQuorumScripts([{ ...task, details: JSON.parse(task.details), member_first_name: "Sam" }], "2027-01-10", "en");
    }
    const pending = await leader("Pending vote");
    const announced = await leader("Ready to announce");
    await changeTaskState(announced, "announce");
    assert.equal((await scripts(pending)).length, 1);
    await assert.rejects(updateAaronicSustaining("other"), /Choose where/);
    await updateAaronicSustaining("ward");
    await updateTaskType("calling", { durationMinutes: 20 });
    assert.equal((await definition("ward")).configuration.aaronicSustaining, "ward");
    assert.equal((await definition("other")).configuration.aaronicSustaining, undefined);
    assert.equal(await agenda(announced), "priesthood_aaronic_inform");
    await saveTaskEdit(pending, { details, description: "From an older tab" });
    assert.equal(await agenda(pending), "sustain");
    assert.deepEqual(await scripts(pending), []);
    await assert.rejects(changeTaskState(pending, "announce"), /Unknown state/);
    await addSuggestedTaskToMeeting("ward", "meeting", pending);
    const fresh = await leader("New vote");
    assert.equal(await agenda(fresh), "sustain");
    await updateAaronicSustaining("quorum");
    assert.equal((await definition("ward")).configuration.durationMinutes, 20);
    assert.equal(await agenda(pending), "sustain");
    assert.deepEqual(await scripts(pending), []);
    assert.equal(await agenda(fresh), undefined);
    assert.equal((await scripts(fresh)).length, 1);
    await changeTaskState(fresh, "announce");
    assert.equal(await agenda(fresh), "priesthood_aaronic_inform");
  });

  const { loadBoard } = await import("../callings/load.ts");
  const board = () => loadBoard(prisma, "ward");
  const standalone = async (memberId, type, position, title) => {
    const details = position && { kind: "calling", ...position };
    await createTask({ type, memberId, details, title });
    return prisma.task.findFirstOrThrow({ where: { member_id: memberId, type, completed_at: null } });
  };
  for (const id of ["current", "incoming", "youth"]) {
    await prisma.member.create({ data: {
      id, ward_id: "ward", first_name: id, last_name: "Member", gender: id === "youth" ? "m" : "f",
      is_baptized: true, birth_date: id === "youth" ? "2012-01-01" : "1982-01-01",
    } });
  }
  await t.test("standalone tasks require a release first and only apply once", async () => {
    const position = { organisation: "relief_society", role: "president" };
    const first = await standalone("current", "calling", position);
    await changeTaskState(first.id, "done");
    const before = await board();
    assert.deepEqual(before.current, [{ position, memberId: "current", sustained: null }]);
    const call = await standalone("incoming", "calling", position);
    const blocked = await changeTaskState(call.id, "done");
    assert.match(blocked.error, /release/i);
    assert.equal((await read(call.id)).completed_at, null);
    assert.deepEqual(await board(), before);
    const release = await standalone("current", "calling_release", undefined, "FHV-Präsidentin");
    await saveTaskEdit(release.id, { state: "done" });
    assert.equal((await board()).current[0].memberId, null);
    await saveTaskEdit(call.id, { state: "done" });
    const after = await board();
    assert.deepEqual(after.current, [{ position, memberId: "incoming", sustained: null }]);
    assert.equal(after.revision, before.revision + 2);
    await reopenTask(first.id);
    await changeTaskState(first.id, "done");
    assert.deepEqual(await board(), after);
    assert.deepEqual((await loadBoard(prisma, "other")).current, []);
  });

  await t.test("standalone custom calls retain their organisation and release only the named member", async () => {
    const position = { organisation: "primary" };
    for (const id of ["current", "incoming"]) {
      const call = await standalone(id, "calling", position, "Camp coordinator");
      await changeTaskState(call.id, "done");
    }
    const release = await standalone("current", "calling_release", position, "Camp coordinator");
    await changeTaskState(release.id, "done");
    const rows = (await board()).current.filter(r => r.position.title === "Camp coordinator");
    assert.equal(rows.length, 2);
    assert.ok(rows.every(r => r.position.organisation === "primary"));
    assert.deepEqual(rows.map(r => r.memberId).sort(), ["incoming", null]);
  });

  await t.test("unspecified classes, missing positions and ambiguous releases never guess", async () => {
    const teacher = { organisation: "primary", role: "teacher" };
    await prisma.current_calling.createMany({ data: ["Sunbeams", "Valiant"].map(group => ({
      ward_id: "ward", member_id: "current", position: JSON.stringify({ ...teacher, group }),
    })) });
    const before = await board();
    for (const [id, type, details] of [
      ["current", "calling_release", teacher],
      ["incoming", "calling", teacher],
      ["incoming", "calling", { organisation: "young_women", role: "president" }],
      ["incoming", "calling", { organisation: "other" }],
    ]) {
      const task = await standalone(id, type, details);
      assert.ok((await changeTaskState(task.id, "done")).notice);
      assert.ok((await read(task.id)).completed_at);
      assert.deepEqual(await board(), before);
    }
    const release = await standalone("current", "calling_release", teacher, "Primary teacher (Sunbeams)");
    await changeTaskState(release.id, "done");
    const rows = (await board()).current;
    assert.equal(rows.find(r => r.position.group === "Sunbeams").memberId, null);
    assert.equal(rows.find(r => r.position.group === "Valiant").memberId, "current");
    const repeated = await standalone("current", "calling_release", teacher, "Primary teacher (Sunbeams)");
    assert.ok((await changeTaskState(repeated.id, "done")).notice);
    assert.deepEqual((await board()).current, rows);
  });

  await t.test("a standalone call and release preserve the selected quorum or class", async () => {
    for (const [member, position, ageGroup] of [
      ["youth", { organisation: "aaronic_priesthood_quorums", quorum: "teachers", role: "president" }],
      ["incoming", { organisation: "young_women", role: "adviser" }, "Builders of Faith"],
    ]) {
      const details = { ...position, ageGroup };
      const seat = async () => (await board()).current.find(r =>
        r.position.organisation === position.organisation && r.position.role === position.role &&
        r.position.quorum === position.quorum && r.position.group === ageGroup);
      const call = await standalone(member, "calling", details);
      await changeTaskState(call.id, "done");
      assert.equal((await seat()).memberId, member);
      const release = await standalone(member, "calling_release", details);
      await changeTaskState(release.id, "done");
      assert.equal((await seat()).memberId, null);
    }
  });
});
