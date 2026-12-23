import test from "node:test";
import assert from "node:assert/strict";
import { digestProgress, groupDigestTasks } from "./reminder-groups.ts";
import { renderTaskDigest } from "./reminder-email.ts";

const task = (typeKey, type, progress, title) => ({
  assignment: { kind: "self", name: "Alex" },
  typeKey,
  type,
  progress,
  title,
  state: "Awaiting next step",
  typeColor: "#6366f1",
  stateColor: "#a855f7",
  description: null,
  member: null,
  due_date: null,
  priority: "normal",
});
const digest = (tasks) => ({
  to: "preview@example.com",
  name: "Alex",
  wardName: "Preview Ward",
  sundayDate: "2026-10-04",
  meetingTime: "09:00",
  timeZone: "UTC",
  tasksUrl: "https://example.com/tasks?filter=mine",
  tasks,
});

test("all built-in task families group by stable key, independent of ward labels", () => {
  const keys = [
    [
      "temple_recommend",
      "temple_recommend_limited",
      "temple_endowment_living",
      "temple_sealing_living",
    ],
    ["priesthood_aaronic", "priesthood_aaronic_adult", "priesthood_melchizedek"],
    ["calling", "calling_release"],
    [
      "youth_interview",
      "check_in",
      "patriarchal_blessing_recommend",
      "missionary_recommendation",
    ],
    ["child_baptism", "child_naming_blessing"],
    ["todo", "custom_type", "unknown_type"],
  ];
  const tasks = keys
    .flat()
    .reverse()
    .map((key) => task(key, "Ward-specific name", 0, key));
  const groups = groupDigestTasks(tasks);
  assert.deepEqual(
    groups.map((g) => g.name),
    [
      "Temple",
      "Priesthood",
      "Callings",
      "Interviews & recommendations",
      "Children & ordinances",
      "Other tasks",
    ],
  );
  groups.forEach((group, index) =>
    assert.deepEqual(
      group.tasks.map((t) => t.typeKey).sort(),
      [...keys[index]].sort(),
    ),
  );
  assert.equal(groups.flatMap((g) => g.tasks).length, tasks.length);
  assert.deepEqual(groupDigestTasks([]), []);
});

test("sorts 100% to 0% within groups, then type name, preserving equal ties", () => {
  const tasks = [
    task("todo", "Task", 1, "Other group"),
    task("temple_recommend", "Z type", 0, "Zero"),
    task("temple_recommend", "Z type", 0.5, "Newest tie"),
    task("temple_recommend", "Z type", 0.5, "Older tie"),
    task("temple_recommend_limited", "A type", 0.5, "Alphabetical tie"),
    task("temple_recommend", "Z type", 1, "Hundred"),
  ];
  const original = [...tasks];
  const groups = groupDigestTasks(tasks);
  assert.deepEqual(
    groups[0].tasks.map((t) => t.title),
    ["Hundred", "Alphabetical tie", "Newest tie", "Older tie", "Zero"],
  );
  assert.deepEqual(tasks, original);
  const email = renderTaskDigest(digest(tasks));
  for (const output of [email.text, email.html]) {
    assert.ok(output.indexOf("Hundred") < output.indexOf("Zero"));
    assert.ok(output.indexOf("Zero") < output.indexOf("Other group"));
    assert.match(output, /100%/);
    assert.match(output, /50%/);
  }
  assert.doesNotMatch(email.html, /Priesthood/);
});

test("missing metadata falls back safely and unsafe colors cannot inject HTML", () => {
  const invalid = task("custom", "Custom <type>", NaN, "A long title");
  invalid.typeColor = '#ffffff" onmouseover="alert(1)';
  invalid.stateColor = "red;background:url(https://example.com/tracker)";
  const email = renderTaskDigest(digest([invalid]));
  assert.match(email.html, /Other tasks/);
  assert.match(email.html, /Custom &lt;type&gt;/);
  assert.match(email.html, /0%/);
  assert.doesNotMatch(email.html, /onmouseover|tracker|NaN/);
  assert.equal(digestProgress(task("todo", "Task", -1, "Low")), 0);
  assert.equal(digestProgress(task("todo", "Task", 2, "High")), 1);
  assert.equal(digestProgress({ type: "Legacy", state: "todo" }), 0);
});

test("delegated owned tasks have 50% opacity and assignment names are escaped only in HTML", () => {
  const self = task("todo", "Task", 0.5, "Self assigned");
  const delegated = { ...task("todo", "Task", 0.5, "Delegated owned"), assignment: { kind: "other", name: '<Alex & "Sam">' } };
  const unassigned = { ...task("todo", "Task", 0, "Owned unassigned"), assignment: { kind: "unassigned" } };
  const email = renderTaskDigest(digest([self, delegated, unassigned]));
  assert.match(email.html, /color:#726b75">Delegated owned/);
  assert.match(email.html, /color:#252126">Self assigned/);
  assert.match(email.html, /color:#252126">Owned unassigned/);
  const delegatedRow = email.html.split('<tr><td style="padding:12px 16px;')[2];
  assert.match(delegatedRow, /^opacity:0\.5;/);
  assert.doesNotMatch(delegatedRow, /#6366f1|#a855f7/);
  assert.equal(email.html.match(/opacity:0\.5/g)?.length, 1);
  assert.match(email.html, /Assigned to &lt;Alex &amp; &quot;Sam&quot;&gt;/);
  assert.match(email.text, /Assigned to <Alex & "Sam">/);
  assert.match(email.html, /Unassigned/);
  assert.match(email.text, /Unassigned/);
  assert.match(email.text, /3 unfinished tasks/);
  assert.match(email.html, />View tasks<\/a>/);
});

test("assignment labels omit the recipient but retain other people with the same name", () => {
  const self = task("todo", "Task", 0, "My task");
  const other = { ...self, title: "Someone else's task", assignment: { kind: "other", name: "Alex" } };
  for (const output of Object.values(renderTaskDigest(digest([self])))) {
    assert.doesNotMatch(output, /Assigned to/);
  }
  const email = renderTaskDigest(digest([self, other]));
  for (const output of [email.html, email.text]) {
    assert.equal(output.match(/Assigned to Alex/g)?.length, 1);
  }
});

test("type icons precede renamed type labels and custom types use a tag", () => {
  const cases = [
    ["todo", "📋"],
    ["calling", "💼 +"],
    ["calling_release", "💼 −"],
    ["custom", "🏷️"],
    [undefined, "🏷️"],
  ];
  for (const [key, icon] of cases) {
    const email = renderTaskDigest(digest([task(key, "Ward label", 0, "Task heading")]));
    assert.ok(email.html.includes(`${icon}</span> Ward label`));
    assert.ok(email.text.includes(`Type: ${icon} Ward label`));
  }
});

test("descriptions show saved task text without generic next-step filler", () => {
  const plainTask = task("todo", "Task", 0, "No description");
  const describedTask = { ...plainTask, title: "With description", description: "Call <Jamie> about Tuesday." };
  const email = renderTaskDigest(digest([plainTask, describedTask]));
  for (const output of [email.html, email.text]) {
    assert.doesNotMatch(output, /Review the next step before Sunday\./);
  }
  assert.match(email.html, /Call &lt;Jamie&gt; about Tuesday\./);
  assert.match(email.text, /Call <Jamie> about Tuesday\./);
});

test("welcome reminders replace the manual name with the linked member's name", () => {
  const manual = task("member_welcome", "Welcome member", 0, "Lea Weber");
  const member = { first_name: "Pat", last_name: "Example" };
  const email = renderTaskDigest(digest([
    manual,
    { ...manual, member, title: "Patrick Temporary" },
    { ...task("calling", "Calling", 0, "Adviser"), member },
  ]));
  for (const output of [email.text, email.html]) {
    assert.match(output, /Lea Weber/);
    assert.doesNotMatch(output, /Patrick Temporary/);
    assert.equal(output.match(/Pat Example/g)?.length, 2);
    assert.match(output, /Pat Example — Adviser/);
  }
});
