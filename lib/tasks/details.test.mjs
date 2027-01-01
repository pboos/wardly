import assert from "node:assert/strict";
import test from "node:test";
import { withAaronicSustaining } from "./calling-details.ts";
import { suggestedCallingTitle } from "./calling-title.ts";
import { DEFAULT_TASK_TYPES } from "./defaults.ts";
import {
  callingAudience,
  callingRoles,
  organisations,
  quorums,
  parseTaskDetails,
  resolveTaskType,
  suggestOffice,
  validateTaskDetails,
} from "./details.ts";
import { sortTasksByProgress } from "./sort.ts";

function base(type) {
  return DEFAULT_TASK_TYPES.find((item) => item.type === type);
}

function agendaSteps(type) {
  return type.states.filter((state) => state.sunday_meeting_item_type)
    .map((state) => [state.state, state.sunday_meeting_item_type]);
}

test("the calling picker follows the organisation directory order", () => {
  assert.deepEqual(organisations.map(({ label }) => label), [
    "Bishopric", "Elders Quorum", "Relief Society", "Aaronic Priesthood Quorums",
    "Young Women", "Sunday School", "Primary", "Ward Missionaries",
    "Temple and Family History", "Young Single Adult", "Other Callings", "Stake",
  ]);
});

test("every organisation supports manual titles without a preset role", () => {
  for (const { value: organisation } of organisations) {
    const details = { kind: "calling", organisation };
    assert.deepEqual(validateTaskDetails("calling", details, null), details);
    assert.deepEqual(parseTaskDetails("calling", JSON.stringify(details)), details);
    assert.equal(suggestedCallingTitle(details, "en"), "");
    assert.equal(callingAudience(details), organisation === "elders_quorum" ? "quorum" : "ward");
    assert.deepEqual(agendaSteps(resolveTaskType(base("calling"), details)),
      organisation === "elders_quorum" ? [] : [["sustain", "sustain"]]);
    const legacy = { ...details, role: "other" };
    assert.deepEqual(parseTaskDetails("calling", JSON.stringify(legacy)), details);
    assert.ok(!callingRoles(organisation).some(role => role.value === "other"));
  }
  assert.deepEqual(callingRoles("other"), []);
});

test("Aaronic quorum and role are independently optional, but youth leadership needs a quorum", () => {
  const details = { kind: "calling", organisation: "aaronic_priesthood_quorums" };
  const choices = callingRoles(details.organisation);
  assert.deepEqual(choices.map(role => role.value), ["adviser", "specialist"]);
  for (const { value: role, label } of choices) {
    const calling = validateTaskDetails("calling", { ...details, role }, null);
    assert.equal(suggestedCallingTitle(calling, "en"), label);
    assert.ok(suggestedCallingTitle(calling, "de"));
    assert.equal(callingAudience(calling), "ward");
  }
  const manual = { ...details, quorum: "teachers" };
  assert.deepEqual(validateTaskDetails("calling", manual, null), manual);
  for (const invalid of [
    { organisation: "" }, { organisation: "invalid" }, { quorum: "invalid" },
    { organisation: "primary", quorum: "teachers" }, { role: "secretary" },
    { quorum: "priests", role: "president" }, { role: false }, { quorum: null },
  ]) {
    assert.throws(() => validateTaskDetails("calling", { ...details, ...invalid }, null));
  }
});

test("calling roles choose the sustaining audience and announcement independently", () => {
  const cases = [
    ["aaronic_priesthood_quorums", "deacons", "president", "quorum", "announce"],
    ["aaronic_priesthood_quorums", "teachers", "first_counselor", "quorum", "announce"],
    ["aaronic_priesthood_quorums", "priests", "first_assistant", "quorum", "announce"],
    ["aaronic_priesthood_quorums", "priests", "secretary", "quorum", "announce"],
    ["aaronic_priesthood_quorums", "deacons", "adviser", "ward", "sustain"],
    ["aaronic_priesthood_quorums", "teachers", "specialist", "ward", "sustain"],
    ["young_women", undefined, "first_counselor", "age_group", "announce"],
    ["young_women", undefined, "adult_secretary", "ward", "sustain"],
    ["elders_quorum", undefined, "president", "ward", "sustain"],
    ["elders_quorum", undefined, "second_counselor", "ward", "sustain"],
    ["elders_quorum", undefined, "secretary", "quorum", null],
    ["relief_society", undefined, "teacher", "ward", "sustain"],
    ["ward_missionaries", undefined, "mission_leader", "ward", "sustain"],
    ["ward_missionaries", undefined, "missionary", "ward", "sustain"],
    ["temple_and_family_history", undefined, "leader", "ward", "sustain"],
    ["temple_and_family_history", undefined, "consultant", "ward", "sustain"],
    ["young_single_adult", undefined, "leader", "ward", "sustain"],
    ["other", undefined, "other", "ward", "sustain"],
  ];
  for (const [organisation, quorum, role, audience, agendaState] of cases) {
    const details = validateTaskDetails("calling", { kind: "calling", organisation, quorum, role }, null);
    assert.equal(callingAudience(details), audience);
    const workflow = resolveTaskType(base("calling"), details);
    assert.deepEqual(agendaSteps(workflow), agendaState === "announce"
      ? [["announce", "priesthood_aaronic_inform"]]
      : agendaState === "sustain" ? [["sustain", "sustain"]] : []);
    const steps = workflow.states.map(({ state }) => state);
    const end = agendaState === "announce" ? ["record", "announce", "done"] : ["record", "done"];
    assert.deepEqual(steps.slice(-end.length), end);
  }
  assert.deepEqual(agendaSteps(resolveTaskType(base("calling"), null)), [["sustain", "sustain"]]);
  assert.equal(callingRoles("aaronic_priesthood_quorums", "deacons").find(({ value }) => value === "president").label,
    "Deacons quorum president");
});

test("the sacrament meeting preference changes only Aaronic youth quorum leadership", () => {
  for (const { value: organisation } of organisations) {
    const groups = organisation === "aaronic_priesthood_quorums" ? [undefined, ...quorums.map(q => q.value)] : [undefined];
    for (const quorum of groups) {
      for (const role of [undefined, ...callingRoles(organisation, quorum).map(r => r.value)]) {
        const original = { kind: "calling", organisation, quorum, role };
        const changed = withAaronicSustaining(original, "ward");
        if (organisation === "aaronic_priesthood_quorums" && callingAudience(original) === "quorum") {
          assert.equal(callingAudience(changed), "ward");
          const workflow = resolveTaskType(base("calling"), changed);
          assert.deepEqual(agendaSteps(workflow), [["sustain", "sustain"]]);
          assert.ok(!workflow.states.some(s => s.state === "announce"));
          assert.deepEqual(withAaronicSustaining(changed, "quorum"), original);
        } else {
          assert.deepEqual(changed, original);
        }
      }
    }
  }
});

test("bad or mismatched stored details are readable and invalid new details fail validation", () => {
  assert.equal(parseTaskDetails("calling", "{"), null);
  assert.equal(parseTaskDetails("calling", '{"kind":"member_welcome","reason":"moved_in"}'), null);
  assert.equal(parseTaskDetails("calling", '{"kind":"calling","organisation":"primary","role":"unknown"}'), null);
  assert.throws(() => validateTaskDetails("calling", null, null));
  assert.throws(() => validateTaskDetails("calling", {
    kind: "calling", organisation: "aaronic_priesthood_quorums", role: "president",
  }, null));
  assert.equal(validateTaskDetails("other", { kind: "calling" }, null), null);
});

test("Aaronic office eligibility uses age reached in the selected year", () => {
  assert.deepEqual([2026, 2027, 2029, 2031].map((year) => suggestOffice(2015, year)),
    [null, "deacon", "teacher", "priest"]);
  assert.equal(suggestOffice(null, 2026), null);
  const deacon = { kind: "priesthood_aaronic", office: "deacon", ordinationYear: 2027 };
  assert.deepEqual(validateTaskDetails(deacon.kind, deacon, 2015), { ...deacon, firstConferral: true });
  assert.throws(() => validateTaskDetails(deacon.kind, { ...deacon, ordinationYear: 2026 }, 2015));
  const priest = { ...deacon, office: "priest" };
  assert.throws(() => validateTaskDetails(priest.kind, priest, null));
  assert.throws(() => validateTaskDetails(priest.kind, { ...priest, firstConferral: false }, 2015));
  assert.deepEqual(validateTaskDetails(priest.kind, { ...priest, firstConferral: false }, null),
    { ...priest, firstConferral: false });
});

test("typed Aaronic ordinations route to ward sustaining while legacy data remains visible", () => {
  const definition = base("priesthood_aaronic");
  const details = { kind: "priesthood_aaronic", office: "priest", ordinationYear: 2027, firstConferral: false };
  const actual = resolveTaskType(definition, parseTaskDetails(definition.type, JSON.stringify(details)));
  assert.deepEqual(actual.states.map(({ state, label }) => [state, label]), [
    ["todo", "Interview"],
    ["sustain", "Sustain in sacrament meeting"],
    ["confer_ordain", "Ordain"],
    ["record", "Record in LCR"],
    ["done", "Done"],
  ]);
  assert.deepEqual(agendaSteps(actual), [["sustain", "sustain"]]);
  const firstConferral = resolveTaskType(definition, { ...details, firstConferral: true });
  assert.equal(firstConferral.states.find(({ state }) => state === "confer_ordain").label, "Confer & Ordain");
  const legacy = resolveTaskType(definition, null);
  assert.deepEqual(agendaSteps(legacy), []);
  assert.equal(legacy.states.find(({ state }) => state === "in_front_of_ward").label, "Review previous announcement");
});

test("welcome uses a reason-specific prep step and offers only the welcome step to Sunday", () => {
  for (const [reason, label] of [["moved_in", "Obtain membership record"], ["recent_convert", "Verify baptism and confirmation"]]) {
    const details = validateTaskDetails("member_welcome", { kind: "member_welcome", reason }, null);
    const actual = resolveTaskType(base("member_welcome"), details);
    assert.equal(actual.states[0].label, label);
    assert.deepEqual(agendaSteps(actual), [["welcome", "member_welcome"]]);
  }
  assert.throws(() => validateTaskDetails("member_welcome", { kind: "member_welcome", reason: "unknown" }, null));
});

test("task list progress reflects whether the calling has a later announcement", () => {
  const type = "calling";
  const state = "record";
  const local = { id: "local", type, state, is_starred: false, details: {
    kind: type, organisation: "aaronic_priesthood_quorums", quorum: "deacons", role: "secretary",
  } };
  const ward = { id: "ward", type, state, is_starred: false, details: {
    kind: type, organisation: "relief_society", role: "teacher",
  } };
  assert.deepEqual(sortTasksByProgress([local, ward], DEFAULT_TASK_TYPES).map(({ id }) => id), ["ward", "local"]);
});

test("calling titles follow the ward language and leave custom roles blank", () => {
  for (const { value: organisation } of organisations) {
    const choices = organisation === "aaronic_priesthood_quorums" ? quorums.map(q => q.value) : [undefined];
    for (const quorum of choices) {
      for (const { value: role, label } of callingRoles(organisation, quorum)) {
        const details = { kind: "calling", organisation, quorum, role };
        assert.equal(suggestedCallingTitle(details, "en"), role === "other" ? "" : label);
        const german = suggestedCallingTitle(details, "de");
        assert.equal(german.length > 0, role !== "other", label);
        assert.notEqual(german, label);
      }
    }
  }
});
