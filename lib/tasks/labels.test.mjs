import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createTranslator } from "next-intl";
import { DEFAULT_TASK_TYPES } from "./defaults.ts";
import { resolveTaskType } from "./details.ts";
import { taskStateLabel, taskTypeName } from "./labels.ts";

function translator(locale) {
  const url = new URL(`../../messages/${locale}.json`, import.meta.url);
  return createTranslator({ locale, messages: JSON.parse(readFileSync(url, "utf8")) });
}

const de = translator("de");
const en = translator("en");
const type = (name) => DEFAULT_TASK_TYPES.find((t) => t.type === name);

test("the default temple recommend type renders its German name and states", () => {
  const templeRecommend = type("temple_recommend");
  assert.equal(taskTypeName(templeRecommend, de), "Tempelempfehlungsschein");
  assert.equal(taskStateLabel(templeRecommend, "stake_interview", de), "Pfahlinterview");
});

test("a ward override keeps its stored name", () => {
  const override = { ...type("temple_recommend"), name: "Recommend interviews", source: "override" };
  assert.equal(taskTypeName(override, de), "Recommend interviews");
  assert.equal(taskStateLabel(override, "stake_interview", de), "Pfahlinterview");
});

test("an override that keeps the English default name is translated", () => {
  const override = { ...type("calling"), source: "override" };
  assert.equal(taskTypeName(override, de), "Berufung");
});

test("an override with a different name keeps it", () => {
  const override = { ...type("calling"), name: "Berufungen planen", source: "override" };
  assert.equal(taskTypeName(override, de), "Berufungen planen");
});

test("a custom type without a built-in key keeps its stored name", () => {
  const custom = { ...type("todo"), type: "visit", name: "Task", source: "custom" };
  assert.equal(taskTypeName(custom, de), "Task");
});

test("custom types and ward-stored states keep their stored labels", () => {
  const custom = {
    ...type("todo"), type: "visit", name: "Visit", source: "custom",
    states: [{ ...type("todo").states[0], id: "s1", state: "todo", label: "Plan visit" }],
  };
  assert.equal(taskTypeName(custom, de), "Visit");
  assert.equal(taskStateLabel(custom, "todo", de), "Plan visit");

  const stored = { ...type("todo"), states: [{ ...type("todo").states[0], id: "s2", label: "Offen bleiben" }] };
  assert.equal(taskStateLabel(stored, "todo", de), "Offen bleiben");
});

test("unknown states fall back to the stored label or the state id", () => {
  const todo = type("todo");
  const extra = { ...todo, states: [...todo.states, { ...todo.states[0], state: "later", label: "Later" }] };
  assert.equal(taskStateLabel(extra, "later", de), "Later");
  assert.equal(taskStateLabel(todo, "missing", de), "missing");
});

test("labels from task details are translated", () => {
  const youthCalling = resolveTaskType(type("calling"), {
    kind: "calling", organisation: "aaronic_priesthood_quorums", quorum: "deacons", role: "president",
  });
  assert.equal(taskStateLabel(youthCalling, "sustain", de), "Im Diakonskollegium bestätigen");
  const ordination = resolveTaskType(type("priesthood_aaronic"), {
    kind: "priesthood_aaronic", office: "teacher", ordinationYear: 2027, firstConferral: false,
  });
  assert.equal(taskStateLabel(ordination, "confer_ordain", de), "Ordinieren");
  const welcome = resolveTaskType(type("member_welcome"), { kind: "member_welcome", reason: "moved_in" });
  assert.equal(taskStateLabel(welcome, "todo", de), "Mitgliedsschein anfordern");
});

test("English messages match every built-in type name and state label", () => {
  const detailVariants = [
    [type("calling"), { kind: "calling", organisation: "young_women", role: "president" }],
    [type("calling"), { kind: "calling", organisation: "elders_quorum", role: "secretary" }],
    ...["deacons", "teachers", "priests"].map((quorum) => [type("calling"),
      { kind: "calling", organisation: "aaronic_priesthood_quorums", quorum, role: "president" }]),
    [type("priesthood_aaronic"), null],
    [type("priesthood_aaronic"), { kind: "priesthood_aaronic", office: "teacher", ordinationYear: 2027, firstConferral: true }],
    [type("priesthood_aaronic"), { kind: "priesthood_aaronic", office: "teacher", ordinationYear: 2027, firstConferral: false }],
    [type("member_welcome"), { kind: "member_welcome", reason: "moved_in" }],
    [type("member_welcome"), { kind: "member_welcome", reason: "recent_convert" }],
  ];
  const resolved = [...DEFAULT_TASK_TYPES, ...detailVariants.map(([base, details]) => resolveTaskType(base, details))];
  for (const taskType of resolved) {
    assert.equal(taskTypeName(taskType, en), taskType.name, taskType.type);
    for (const state of taskType.states) {
      assert.equal(taskStateLabel(taskType, state.state, en), state.label, `${taskType.type}.${state.state}`);
      if (taskType.source === "default") {
        assert.ok(en.has(`taskDefaults.${taskType.type}.states.${state.label_key ?? state.state}`),
          `${taskType.type}.${state.state}`);
      }
    }
  }
});
