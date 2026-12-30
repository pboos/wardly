import test from "node:test";
import assert from "node:assert/strict";
import { digestProgress, groupDigestTasks } from "./reminder-groups.ts";
import { renderTaskDigest } from "./reminder-email.ts";
import { emailLocale } from "../i18n/locales.ts";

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
  locale: "en",
  dateFormat: "yyyy-MM-dd",
  tasks,
});

test("all built-in task families group by stable key, independent of ward labels", async () => {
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
    groups.map((g) => g.key),
    ["temple", "priesthood", "callings", "interviews", "children", "other"],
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

test("sorts 100% to 0% within groups, then type name, preserving equal ties", async () => {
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
  const email = await renderTaskDigest(digest(tasks));
  for (const output of [email.text, email.html]) {
    assert.ok(output.indexOf("Hundred") < output.indexOf("Zero"));
    assert.ok(output.indexOf("Zero") < output.indexOf("Other group"));
    assert.match(output, /100%/);
    assert.match(output, /50%/);
  }
  assert.doesNotMatch(email.html, /Priesthood/);
});

test("missing metadata falls back safely and unsafe colors cannot inject HTML", async () => {
  const invalid = task("custom", "Custom <type>", NaN, "A long title");
  invalid.typeColor = '#ffffff" onmouseover="alert(1)';
  invalid.stateColor = "red;background:url(https://example.com/tracker)";
  const email = await renderTaskDigest(digest([invalid]));
  assert.match(email.html, /Other tasks/);
  assert.match(email.html, /Custom &lt;type&gt;/);
  assert.match(email.html, /0%/);
  assert.doesNotMatch(email.html, /onmouseover|tracker|NaN/);
  assert.equal(digestProgress(task("todo", "Task", -1, "Low")), 0);
  assert.equal(digestProgress(task("todo", "Task", 2, "High")), 1);
  assert.equal(digestProgress({ type: "Legacy", state: "todo" }), 0);
});

test("delegated owned tasks have 50% opacity and assignment names are escaped only in HTML", async () => {
  const self = task("todo", "Task", 0.5, "Self assigned");
  const delegated = { ...task("todo", "Task", 0.5, "Delegated owned"), assignment: { kind: "other", name: '<Alex & "Sam">' } };
  const unassigned = { ...task("todo", "Task", 0, "Owned unassigned"), assignment: { kind: "unassigned" } };
  const email = await renderTaskDigest(digest([self, delegated, unassigned]));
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

test("assignment labels omit the recipient but retain other people with the same name", async () => {
  const self = task("todo", "Task", 0, "My task");
  const other = { ...self, title: "Someone else's task", assignment: { kind: "other", name: "Alex" } };
  for (const output of Object.values(await renderTaskDigest(digest([self])))) {
    assert.doesNotMatch(output, /Assigned to/);
  }
  const email = await renderTaskDigest(digest([self, other]));
  for (const output of [email.html, email.text]) {
    assert.equal(output.match(/Assigned to Alex/g)?.length, 1);
  }
});

test("type icons precede renamed type labels and custom types use a tag", async () => {
  const cases = [
    ["todo", "📋"],
    ["calling", "💼 +"],
    ["calling_release", "💼 −"],
    ["custom", "🏷️"],
    [undefined, "🏷️"],
  ];
  for (const [key, icon] of cases) {
    const email = await renderTaskDigest(digest([task(key, "Ward label", 0, "Task heading")]));
    assert.ok(email.html.includes(`${icon}</span> Ward label`));
    assert.ok(email.text.includes(`Type: ${icon} Ward label`));
  }
});

test("descriptions show saved task text without generic next-step filler", async () => {
  const plainTask = task("todo", "Task", 0, "No description");
  const describedTask = { ...plainTask, title: "With description", description: "Call <Jamie> about Tuesday." };
  const email = await renderTaskDigest(digest([plainTask, describedTask]));
  for (const output of [email.html, email.text]) {
    assert.doesNotMatch(output, /Review the next step before Sunday\./);
  }
  assert.match(email.html, /Call &lt;Jamie&gt; about Tuesday\./);
  assert.match(email.text, /Call <Jamie> about Tuesday\./);
});

test("welcome reminders replace the manual name with the linked member's name", async () => {
  const manual = task("member_welcome", "Welcome member", 0, "Lea Weber");
  const member = { first_name: "Pat", last_name: "Example" };
  const email = await renderTaskDigest(digest([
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

test("emailLocale prefers the user's language, then the ward content language, then English", () => {
  assert.equal(emailLocale({ locale: "fr" }, { content_locale: "de" }), "fr");
  assert.equal(emailLocale({ locale: null }, { content_locale: "de" }), "de");
  assert.equal(emailLocale({ locale: null }, { content_locale: "en" }), "en");
  assert.equal(emailLocale({ locale: "xx" }, { content_locale: "../de" }), "en");
});

test("a German user with dd.MM.yyyy gets a German reminder with their date format", async () => {
  const due = { ...task("todo", "Aufgabe", 0, "Kalender prüfen"), due_date: "2026-12-28" };
  const email = await renderTaskDigest({
    ...digest([due, { ...task("calling", "Berufung", 0, "Lehrer"), assignment: { kind: "unassigned" } }]),
    sundayDate: "2026-12-27",
    locale: "de",
    dateFormat: "dd.MM.yyyy",
  });
  assert.equal(email.subject, "Deine Sonntagsaufgaben — Preview Ward — 27.12.2026");
  for (const output of [email.text, email.html]) {
    assert.match(output, /27\.12\.2026/);
    assert.match(output, /Fällig: 28\.12\.2026/);
    assert.match(output, /Berufungen/);
    assert.match(output, /Nicht zugewiesen/);
    assert.match(output, /2 offene Aufgaben/);
    assert.doesNotMatch(output, /Your Sunday tasks|Unassigned|Due:/);
  }
  assert.match(email.html, /<html lang="de-CH">/);
  assert.match(email.html, /Der Abendmahlsgottesdienst beginnt um 09:00/);
});

test("a null-locale user follows the ward content language", async () => {
  const german = await renderTaskDigest({
    ...digest([task("todo", "Task", 0, "Check")]),
    locale: emailLocale({ locale: null }, { content_locale: "de" }),
  });
  assert.match(german.subject, /^Deine Sonntagsaufgaben/);
  const english = await renderTaskDigest({
    ...digest([task("todo", "Task", 0, "Check")]),
    locale: emailLocale({ locale: null }, { content_locale: "en" }),
    dateFormat: "auto",
  });
  assert.equal(english.subject, "Your Sunday tasks — Preview Ward — 10/04/2026");
  assert.match(english.html, /starts at 9:00 AM/);
});

test("translated reminders still escape names and translated text in HTML", async () => {
  const delegated = { ...task("todo", "Aufgabe", 0, "<b>Titel</b>"), assignment: { kind: "other", name: "<Sam & Co>" } };
  const email = await renderTaskDigest({
    ...digest([delegated]),
    name: '<Alex "A">',
    wardName: "A & B",
    locale: "de",
  });
  assert.match(email.html, /Hallo &lt;Alex &quot;A&quot;&gt;,/);
  assert.match(email.html, /Zugewiesen an &lt;Sam &amp; Co&gt;/);
  assert.match(email.html, /A &amp; B/);
  assert.match(email.html, /&lt;b&gt;Titel&lt;\/b&gt;/);
  assert.doesNotMatch(email.html, /<Alex|<Sam|<b>Titel/);
  assert.match(email.text, /Hallo <Alex "A">,/);
});
