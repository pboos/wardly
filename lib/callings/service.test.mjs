import { migrateTestDatabase } from "../actions/migrate-test-db.mjs";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { after } from "node:test";
import Database from "better-sqlite3";
import { positionKey } from "./catalog.ts";
import { matchedRows, matchReport } from "./import.ts";
import { effective, status } from "./projection.ts";

const directory = mkdtempSync(join(tmpdir(), "wardly-callings-test-"));
const database = join(directory, "test.db");
process.env.DATABASE_URL = `file:${database}`;
const sqlite = new Database(database);
migrateTestDatabase(sqlite);
sqlite.close();

const { prisma } = await import("../prisma.ts");
const { loadBoard } = await import("./load.ts");
const { PlanError, savePlan } = await import("./service.ts");
const { transitionTask, updateTask } = await import("../tasks/transition.ts");

after(async () => {
  await prisma.$disconnect();
  rmSync(directory, { recursive: true, force: true });
});

const president = { organisation: "relief_society", role: "president" };
const teacher = { organisation: "primary", role: "teacher" };
const assignment = (position, memberId, sustained = null) => ({ position, memberId, sustained });

async function ward(id) {
  await prisma.ward.create({ data: { id, name: id, time_zone: "UTC" } });
  const user = await prisma.user.create({
    data: { ward_id: id, name: "Ward leader", email: `${id}@example.test` },
  });
  const board = () => loadBoard(prisma, id);
  const save = async (command, revision = undefined) =>
    savePlan(id, revision ?? (await board()).revision, command);
  const year = Number((await board()).today.slice(0, 4));
  const member = (first, options = {}) => prisma.member.create({
    data: {
      ward_id: id, first_name: first, last_name: "Member", gender: "f",
      birth_date: "1982-06-01", is_baptized: true, ...options,
    },
  });
  const variant = (name, options = {}) => save({ action: "variant", name, year, ...options });
  return { id, user, year, board, save, member, variant };
}

test("matches only unambiguous current members and atomically replaces one ward's roster", async () => {
  const own = await ward("matching");
  const other = await ward("matching-other");
  const holder = await own.member("Léa");
  await own.member("Mia");
  const selected = await own.member("Mia");
  await own.member("Nora", { is_moved_out: true });
  const outsider = await other.member("Léa");
  const foreignRoster = [assignment(president, outsider.id)];
  await other.save({ action: "import", rows: foreignRoster });

  const report = {
    unit: own.id, language: "en", rows: [
      { organisation: "Relief Society", group: "", title: "Relief Society President",
        name: "  MEMBER,   Le\u0301a  ", sustained: "2026-01-04" },
      { organisation: "Primary", group: "", title: "Primary Teacher", name: "Member, Mia", sustained: null },
      { organisation: "Primary", group: "", title: "Primary Teacher", name: "Member, Nora", sustained: null },
      { organisation: "Primary", group: "", title: "Primary Teacher", name: null, sustained: null },
    ],
  };
  const before = await own.board();
  const matches = matchReport(report, before.members);
  assert.deepEqual(matches.map(({ memberId }) => memberId), [holder.id, null, null, null]);
  assert.deepEqual(matchedRows(matches), [
    assignment(president, holder.id, "2026-01-04"), assignment(teacher, null),
  ]);
  matches[1].memberId = selected.id;
  const rows = matchedRows(matches);
  await own.save({ action: "import", rows }, before.revision);
  let loaded = await own.board();
  assert.equal(loaded.revision, before.revision + 1);
  const byMember = (a, b) => (a.memberId ?? "").localeCompare(b.memberId ?? "");
  assert.deepEqual(loaded.current.toSorted(byMember), rows.toSorted(byMember));

  await assert.rejects(own.save({ action: "import", rows: [rows[1]] }, before.revision), PlanError);
  await assert.rejects(own.save({ action: "import", rows: [assignment(teacher, outsider.id)] }), PlanError);
  await assert.rejects(own.save({ action: "import", rows: [
    assignment(president, holder.id), assignment(president, selected.id),
  ] }), PlanError);
  assert.deepEqual(await own.board(), loaded);
  await own.save({ action: "import", rows: [rows[1]] }, loaded.revision);
  loaded = await own.board();
  assert.deepEqual(loaded.current, [rows[1]]);
  assert.deepEqual((await other.board()).current, foreignRoster);
});

test("creates and copies independent variants and resets an individual change", async () => {
  const own = await ward("variants");
  const other = await ward("variants-other");
  const candidate = await own.member("Candidate");
  const variantId = await own.variant("Early option");
  const foreignId = await other.variant("Early option");
  const freshId = await own.variant("Fresh option");
  await own.save({ action: "plan", variantId, position: teacher, kind: "call", memberId: candidate.id });
  const original = (await own.board()).variants.find(({ id }) => id === variantId).changes[0];
  await own.save({ action: "note", changeId: original.id, pray: true, memo: "Discuss on Sunday" });
  const copiedId = await own.variant("Copied option", { copyId: variantId });
  const board = await own.board();
  const variants = new Map(board.variants.map((variant) => [variant.id, variant]));
  assert.equal(variants.size, 3);
  assert.deepEqual(variants.get(freshId).changes, []);
  assert.equal(variants.get(variantId).year, own.year);
  assert.equal(variants.get(copiedId).year, own.year);
  const [copy] = variants.get(copiedId).changes;
  assert.notEqual(copy.id, original.id);
  assert.deepEqual(copy, { ...original, id: copy.id, pray: true, memo: "Discuss on Sunday" });
  await assert.rejects(own.variant("  early Option  "), PlanError);
  await assert.rejects(own.variant("Foreign copy", { copyId: foreignId }), PlanError);
  await own.save({ action: "reset", changeId: copy.id });
  const saved = await own.board();
  assert.deepEqual(saved.variants.find(({ id }) => id === copiedId).changes, []);
  assert.equal(saved.variants.find(({ id }) => id === variantId).changes[0].memo, "Discuss on Sunday");
});

test("deleting a variant removes its changes but keeps the roster, copies and tasks", async () => {
  const own = await ward("delete-variant");
  const other = await ward("delete-variant-other");
  const member = await own.member("Teacher");
  await own.save({ action: "import", rows: [assignment(teacher, member.id)] });
  const variantId = await own.variant("Original");
  await own.save({ action: "plan", variantId, position: teacher, kind: "release", memberId: member.id });
  const [change] = (await own.board()).variants[0].changes;
  await own.save({ action: "task", changeId: change.id, assigneeId: own.user.id, memo: "Discuss" });
  const copyId = await own.variant("Copy", { copyId: variantId });
  const before = await own.board();
  const task = before.variants.find((v) => v.id === variantId).changes[0].task;
  const remove = { action: "deleteVariant", variantId };
  await assert.rejects(other.save(remove), PlanError);
  await assert.rejects(own.save(remove, before.revision - 1), PlanError);
  await assert.rejects(own.save({ ...remove, variantId: "current" }), PlanError);

  await own.save(remove, before.revision);
  const after = await own.board();
  assert.deepEqual(after.current, before.current);
  assert.deepEqual(after.variants, before.variants.filter((v) => v.id === copyId));
  assert.equal(await prisma.calling_change.count({ where: { variant_id: variantId } }), 0);
  assert.ok(await prisma.task.findUnique({ where: { id: task.id } }));
  await done(own, task.id);
  assert.deepEqual(await own.board(), after);
  await assert.rejects(own.save(remove), PlanError);
  await own.save({ ...remove, variantId: copyId });
  assert.deepEqual((await own.board()).variants, []);
});

test("checks role eligibility when planning a call", async () => {
  const own = await ward("eligibility");
  const variantId = await own.variant("Eligibility");
  const eligible = await own.member("Eligible");
  const underage = await own.member("Underage", { birth_date: `${own.year - 17}-12-31` });
  const wrongGender = await own.member("Ineligible", { gender: "m" });
  const unknownAge = await own.member("Unknown age", { birth_date: null });
  const moved = await own.member("Moved", { is_moved_out: true });
  const plan = (memberId) => ({ action: "plan", variantId, position: president, kind: "call", memberId });
  const before = await own.board();
  for (const member of [underage, wrongGender, unknownAge, moved]) {
    await assert.rejects(own.save(plan(member.id)), PlanError);
  }
  assert.deepEqual(await own.board(), before);
  await own.save(plan(eligible.id));
  const board = await own.board();
  assert.deepEqual(effective(board, board.variants[0]), [assignment(president, eligible.id)]);
});

test("January plans use the selected year for youth eligibility", async () => {
  const own = await ward("january");
  const member = await own.member("Future deacons president", {
    gender: "m", birth_date: `${own.year - 11}-12-31`,
  });
  const position = { organisation: "aaronic_priesthood_quorums", quorum: "deacons", role: "president" };
  const currentId = await own.variant("This year");
  const nextId = await own.variant("January", { year: own.year + 1 });
  const command = { action: "plan", position, kind: "call", memberId: member.id };

  await assert.rejects(own.save({ ...command, variantId: currentId }), PlanError);
  await own.save({ ...command, variantId: nextId });
  const board = await own.board();
  const next = board.variants.find(({ id }) => id === nextId);
  assert.equal(next.year, own.year + 1);
  assert.equal(status(board, next, next.changes[0]), "pending");
  assert.deepEqual(effective(board, next), [assignment(position, member.id)]);
});

test("reimport recomputes conflicts and fulfillment against the latest holders", async () => {
  const own = await ward("reimport");
  const former = await own.member("Former");
  const proposed = await own.member("Proposed");
  const unexpected = await own.member("Unexpected");
  const variantId = await own.variant("Replacement");
  const roster = (memberId) => ({ action: "import", rows: [assignment(president, memberId)] });
  const plan = {
    action: "plan", variantId, position: president,
    kind: "call", memberId: proposed.id, replaceId: former.id,
  };
  await own.save(roster(former.id));
  await own.save(plan);
  const verify = async (expected, holderId) => {
    const board = await own.board();
    const [variant] = board.variants;
    const changes = new Map(variant.changes.map((change) => [change.kind, change]));
    for (const kind of ["release", "call"]) {
      assert.equal(status(board, variant, changes.get(kind)), expected);
    }
    assert.deepEqual(effective(board, variant), [assignment(president, holderId)]);
    return changes.get("call").id;
  };
  const changeId = await verify("pending", proposed.id);
  await own.save(roster(unexpected.id));
  assert.equal(await verify("conflict", unexpected.id), changeId);
  await assert.rejects(own.save({
    action: "task", changeId, assigneeId: own.user.id, memo: "",
  }), PlanError);
  await own.save(roster(proposed.id));
  assert.equal(await verify("fulfilled", proposed.id), changeId);
  assert.equal(await prisma.task.count({ where: { ward_id: own.id } }), 0);
});

test("creates one calling task and one release task and keeps the plan memo", async () => {
  const own = await ward("issuing");
  const other = await ward("issuing-other");
  const former = await own.member("Former");
  const proposed = await own.member("Proposed");
  await own.save({ action: "import", rows: [assignment(president, former.id)] });
  const variantId = await own.variant("Issue");
  await own.save({
    action: "plan", variantId, position: president, kind: "call", memberId: proposed.id, replaceId: former.id,
  });

  const changes = (await own.board()).variants[0].changes;
  for (const [kind, type, memberId, nextState, nextLabel] of [
    ["release", "calling_release", former.id, "in_front_of_ward", "In front of ward"],
    ["call", "calling", proposed.id, "sustain", "Sustain in front of ward"],
  ]) {
    const changeId = changes.find((change) => change.kind === kind).id;
    const note = `Consider this ${kind} on Sunday`;
    await own.save({ action: "note", changeId, memo: note, pray: true });
    const issue = { action: "task", changeId, assigneeId: own.user.id, memo: `  Arrange the ${kind}  ` };
    await assert.rejects(own.save({ ...issue, assigneeId: other.user.id }), PlanError);
    const { revision } = await own.board();
    await own.save(issue, revision);
    await assert.rejects(own.save(issue, revision), PlanError);
    await assert.rejects(own.save(issue), PlanError);

    const getChange = async () => (await own.board()).variants.find(({ id }) => id === variantId)
      .changes.find(({ id }) => id === changeId);
    const linked = await getChange();
    assert.equal(linked.memo, note);
    assert.equal(linked.pray, false);
    assert.equal(linked.task.status, "Check with organisation");
    assert.equal(linked.task.assignee, own.user.name);
    const task = await prisma.task.findUniqueOrThrow({ where: { id: linked.task.id } });
    assert.equal(task.ward_id, own.id);
    assert.equal(task.type, type);
    assert.equal(task.member_id, memberId);
    assert.equal(task.title, "Relief Society president");
    assert.equal(task.assigned_user_id, own.user.id);
    assert.equal(task.owner_user_id, own.user.id);
    assert.equal(task.description, `Arrange the ${kind}`);
    assert.deepEqual(task.details && JSON.parse(task.details),
      { kind: "calling", ...president });
    await prisma.$transaction((tx) => transitionTask(tx, own.id, task.id, nextState));
    assert.equal((await getChange()).task.status, nextLabel);
  }

  const copyId = await own.variant("Alternate", { copyId: variantId });
  const board = await own.board();
  assert.deepEqual(board.variants.find(({ id }) => id === copyId).changes.map(({ task }) => task), [null, null]);
  for (const { id } of changes) await own.save({ action: "reset", changeId: id });
  assert.equal(await prisma.task.count({ where: { ward_id: own.id } }), 2);
});

test("rolls back a partially written replacement and its revision", async () => {
  const own = await ward("rollback");
  const former = await own.member("Former");
  const proposed = await own.member("Proposed");
  await own.save({ action: "import", rows: [assignment(teacher, former.id)] });
  const variantId = await own.variant("Replacement");
  const plan = { action: "plan", variantId, position: teacher, kind: "call", memberId: proposed.id };
  await own.save(plan);
  const before = await own.board();

  await assert.rejects(own.save({ ...plan, replaceId: former.id }, before.revision), PlanError);
  assert.deepEqual(await own.board(), before);
  await own.save({
    action: "plan", variantId, position: teacher, kind: "release", memberId: former.id,
  }, before.revision);
  const after = await own.board();
  assert.equal(after.revision, before.revision + 1);
  assert.deepEqual(effective(after, after.variants[0]), [assignment(teacher, proposed.id)]);
});

test("resetting a release cannot leave two proposed presidents", async () => {
  const own = await ward("single");
  const current = await own.member("President");
  const first = await own.member("First");
  const second = await own.member("Second");
  const variantId = await own.variant("Options");
  await own.save({ action: "import", rows: [assignment(president, current.id)] });
  const replace = memberId => own.save({
    action: "plan", kind: "call", variantId, memberId, position: president, replaceId: current.id,
  });
  await replace(first.id);
  const release = (await own.board()).variants[0].changes.find(c => c.kind === "release");
  await own.save({action: "reset", changeId: release.id});
  await assert.rejects(replace(second.id), PlanError);
  const board = await own.board();
  assert.deepEqual(effective(board, board.variants[0]), board.current);
});

test("a batch moves a proposed call atomically and rolls back every step on failure", async () => {
  const own = await ward("batch");
  const holder = await own.member("Holder");
  const mover = await own.member("Mover");
  const minor = await own.member("Minor", { birth_date: `${own.year - 13}-01-01` });
  await own.save({ action: "import", rows: [assignment(president, holder.id), assignment(teacher, null)] });
  const variantId = await own.variant("Moves");
  const otherId = await own.variant("Other");
  await own.save({ action: "plan", variantId, position: teacher, kind: "call", memberId: mover.id });
  const proposed = (await own.board()).variants.find(({ id }) => id === variantId).changes[0];
  const call = (memberId) => ({
    action: "plan", variantId, position: president, kind: "call", memberId, replaceId: holder.id,
  });
  const before = await own.board();

  await assert.rejects(
    own.save({ action: "batch", steps: [{ action: "reset", changeId: proposed.id }, call(minor.id)] }),
    PlanError,
  );
  await assert.rejects(
    own.save({ action: "batch", steps: [{ action: "reset", changeId: proposed.id }, { ...call(mover.id), variantId: otherId }] }),
    PlanError,
  );
  await assert.rejects(own.save({ action: "batch", steps: [] }), PlanError);
  await assert.rejects(own.save({ action: "batch", steps: [null] }), PlanError);
  assert.deepEqual(await own.board(), before);

  await own.save({ action: "batch", steps: [{ action: "reset", changeId: proposed.id }, call(mover.id)] });
  const after = await own.board();
  assert.equal(after.revision, before.revision + 1);
  const moved = after.variants.find(({ id }) => id === variantId);
  assert.deepEqual(
    moved.changes.map(({ kind, memberId, position }) => [kind, memberId, position.role]).sort(),
    [["call", mover.id, "president"], ["release", holder.id, "president"]],
  );
  assert.deepEqual(
    effective(after, moved).toSorted((a, b) => positionKey(a.position).localeCompare(positionKey(b.position))),
    [assignment(teacher, null), assignment(president, mover.id)]
      .toSorted((a, b) => positionKey(a.position).localeCompare(positionKey(b.position))),
  );
});

test("existing co-teachers are not replacements, new incumbents need review", async () => {
  const own = await ward("teachers");
  const first = await own.member("First");
  const second = await own.member("Second");
  const third = await own.member("Third");
  const roster = (...members) => own.save({action: "import", rows: members.map(m => assignment(teacher, m.id))});
  const variantId = await own.variant("New teachers");
  await roster(first, second);
  await own.save({action:"plan", variantId, kind:"release", memberId:first.id, position:teacher});
  async function releaseState() {
    const board = await own.board();
    const [variant] = board.variants;
    return status(board, variant, variant.changes[0]);
  }
  await roster(second);
  assert.equal(await releaseState(), "fulfilled");
  await roster(first, second);
  await roster(second, third);
  assert.equal(await releaseState(), "conflict");
  await roster(third, second);
  assert.equal(await releaseState(), "conflict");
});

test("the linked Young Women task keeps next January's group and its sustaining audience", async () => {
  const own = await ward("future-group");
  const girl = await own.member("Future president", { birth_date: `${own.year - 13}-12-31` });
  const position = { organisation: "young_women", group: "Messengers of Hope", role: "president" };
  const variantId = await own.variant("Next January", { year: own.year + 1 });
  await own.save({ action: "plan", variantId, position, kind: "call", memberId: girl.id });
  const change = async () => (await own.board()).variants[0].changes[0];
  await own.save({ action: "task", changeId: (await change()).id, assigneeId: own.user.id, memo: "" });
  const task = await prisma.task.findUniqueOrThrow({ where: { id: (await change()).task.id } });
  assert.equal(JSON.parse(task.details).ageGroup, position.group);
  assert.match(task.title, /Messengers of Hope/);
  await prisma.$transaction((tx) => transitionTask(tx, own.id, task.id, "sustain"));
  assert.equal((await change()).task.status, "Sustain in age group");
});

test("changing the Sunday School president rechecks a proposed counsellor", async () => {
  const own = await ward("school-counsellor");
  const first = await own.member("President");
  const replacement = await own.member("Next president", { gender: "m" });
  const candidate = await own.member("Counsellor");
  const position = { organisation: "sunday_school", role: "president" };
  await own.save({ action: "import", rows: [assignment(position, first.id)] });
  const variantId = await own.variant("School");
  await own.save({
    action: "plan", variantId, kind: "call", memberId: candidate.id,
    position: { ...position, role: "first_counselor" },
  });
  await own.save({
    action: "plan", variantId, kind: "call", memberId: replacement.id, replaceId: first.id, position,
  });
  const board = await own.board();
  const variant = board.variants[0];
  const change = variant.changes.find(c => c.memberId === candidate.id);
  assert.equal(status(board, variant, change), "conflict");
  assert.deepEqual(effective(board, variant), [assignment(position, replacement.id)]);
});

test("custom calls retain their parent organisation and subgroup in variants and tasks", async () => {
  const own = await ward("custom");
  const member = await own.member("Planner");
  const variantId = await own.variant("Community");
  const plan = position => own.save({
    action: "plan", variantId, kind: "call", position, memberId: member.id,
  });
  const course = { organisation: "primary", group: "Sunbeams" };
  const aaronic = { organisation: "aaronic_priesthood_quorums", quorum: "teachers" };
  const yw = { organisation: "young_women", group: "Gatherers of Light" };
  await own.save({ action: "import", rows: [assignment({ ...course, title: "Class aide" }, member.id)] });

  for (const invalid of [
    { ...course, group: "Unknown", title: "Planner" },
    { ...course, organisation: "sunday_school", title: "Planner" },
    { ...course, role: "president" },
    { ...aaronic, quorum: "priests", title: "President (bishop)" },
    { ...aaronic, group: "Sunbeams", title: "Planner" },
    { ...yw, role: "adult_president" },
  ]) await assert.rejects(plan(invalid), PlanError);

  for (const [position, title] of [
    [{ organisation: "primary", title: "Planner" }, "Planner"],
    [{ ...course, title: "Planner" }, "Planner (Sunbeams)"],
    [{ ...course, role: "teacher" }, "Primary teacher (Sunbeams)"],
    [{ ...aaronic, title: "Planner" }, "Planner (Teachers quorum)"],
    [{ ...yw, title: "Planner" }, "Planner (Gatherers of Light)"],
  ]) {
    await plan(position);
    const getChange = async () => (await own.board()).variants[0].changes.find(({ position: p }) =>
      p.organisation === position.organisation && p.quorum === position.quorum &&
      p.group === position.group && p.title === position.title && p.role === position.role);
    const change = await getChange();
    assert.deepEqual(change.position, position);
    await own.save({ action: "task", changeId: change.id, assigneeId: own.user.id, memo: "" });
    const task = await prisma.task.findUniqueOrThrow({ where: { id: (await getChange()).task.id } });
    const details = JSON.parse(task.details);
    assert.equal(details.organisation, position.organisation);
    assert.equal(details.quorum, position.quorum);
    assert.equal(details.ageGroup, position.organisation === "young_women" ? yw.group : undefined);
    assert.equal(task.title, title);
    await done(own, task.id);
    assert.ok((await own.board()).current.some(row =>
      row.memberId === member.id && positionKey(row.position) === positionKey(position)));
  }
});

async function issue(own, change) {
  await own.save({ action: "task", changeId: change.id, assigneeId: own.user.id, memo: "" });
  return (await own.board()).variants.flatMap(v => v.changes).find(c => c.id === change.id).task.id;
}

const done = (own, id) => prisma.$transaction(tx => transitionTask(tx, own.id, id, "done"));

test("closing each linked task applies only its change, once, across the shared roster", async () => {
  const own = await ward("completion");
  const former = await own.member("Former");
  const next = await own.member("New");
  await own.save({ action: "import", rows: [assignment(president, former.id, "2020-01-05")] });
  const variantId = await own.variant("January");
  await own.save({
    action: "plan", variantId, position: president, kind: "call", memberId: next.id, replaceId: former.id,
  });
  const proposals = (await own.board()).variants[0].changes;
  const release = await issue(own, proposals.find(c => c.kind === "release"));
  const call = await issue(own, proposals.find(c => c.kind === "call"));
  await own.variant("Copy", { copyId: variantId });
  const before = await own.board();
  await assert.rejects(done(own, call), /release/i);
  assert.deepEqual(await own.board(), before);
  await done(own, release);
  const interim = await own.board();
  assert.deepEqual(interim.current, [assignment(president, null)]);
  assert.deepEqual(interim.variants[0].changes.map(c => c.kind), ["call"]);
  await assert.rejects(own.save({ action: "import", rows: before.current }, before.revision), PlanError);

  const edit = patch => prisma.$transaction(tx => updateTask(tx, own.id, call, { kind: "edit", patch }));
  await assert.rejects(edit({ state: "done", memberId: former.id }), /match/i);
  await prisma.sunday_meeting.create({ data: {
    ward_id: own.id, type: "sacrament", date: "2025-02-02",
    sunday_meeting_item: { create: { type: "sustain", section: "business", order_index: 0, task_id: call } },
  } });
  await edit({ state: "done" });
  const after = await own.board();
  assert.deepEqual(after.current, [assignment(president, next.id, "2025-02-02")]);
  assert.deepEqual(after.variants[0].changes, []);
  assert.deepEqual(after.variants[1], before.variants[1]);
  assert.equal(after.revision, before.revision + 2);
  await done(own, call);
  await prisma.$transaction(tx => updateTask(tx, own.id, release, { kind: "reopen" }));
  await done(own, release);
  assert.deepEqual(await own.board(), after);
});

test("a later import cannot redirect a release or overwrite an imported sustaining date", async () => {
  const own = await ward("completion-import");
  const former = await own.member("Former");
  const next = await own.member("Next");
  const variantId = await own.variant("January");
  const roster = member => own.save({ action: "import", rows: [assignment(teacher, member.id, "2025-02-02")] });
  await roster(former);
  await own.save({ action: "plan", variantId, position: teacher, kind: "release", memberId: former.id });
  await own.save({ action: "plan", variantId, position: teacher, kind: "call", memberId: next.id });
  const changes = (await own.board()).variants[0].changes;
  const release = await issue(own, changes.find(c => c.kind === "release"));
  const call = await issue(own, changes.find(c => c.kind === "call"));
  await roster(await own.member("Unexpected"));
  const conflict = await own.board();
  await assert.rejects(done(own, release), /conflict/i);
  assert.deepEqual(await own.board(), conflict);
  await roster(next);
  await done(own, release);
  await done(own, call);
  const after = await own.board();
  assert.deepEqual(after.current, [assignment(teacher, next.id, "2025-02-02")]);
  assert.deepEqual(after.variants[0].changes, []);
});
