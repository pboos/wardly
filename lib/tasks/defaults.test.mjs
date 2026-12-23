import assert from "node:assert/strict";
import test from "node:test";

import { DEFAULT_TASK_TYPES } from "./defaults.ts";

const expectedTypes = {
  temple_endowment_living: [
    "Bishop interview",
    "Submit to stake",
    "Stake interview",
    "Submitted to temple",
    "Done",
  ],
  temple_sealing_living: [
    "Bishop interview",
    "Submit to stake",
    "Stake interview",
    "Submitted to temple",
    "Done",
  ],
  patriarchal_blessing_recommend: [
    "Bishop interview",
    "Submit in system",
    "Patriarchal blessing",
    "Done",
  ],
  child_baptism: [
    "Interview",
    "Baptism & confirmation",
    "In front of ward",
    "Record in LCR",
    "Certificate",
    "Done",
  ],
  child_naming_blessing: [
    "Prepare child record form",
    "Blessing",
    "Create membership record",
    "Done",
  ],
  missionary_recommendation: [
    "Candidate preparation",
    "Bishop interview",
    "Submit to stake",
    "Stake interview",
    "Confirm submitted by stake",
    "Done",
  ],
  member_welcome: ["Prepare welcome", "Welcome in sacrament meeting", "Done"],
};

test("new automatic task types have their configured lifecycles", () => {
  for (const [type, labels] of Object.entries(expectedTypes)) {
    const definition = DEFAULT_TASK_TYPES.find((item) => item.type === type);
    assert.ok(definition, `${type} should be defined`);
    assert.equal(definition.enabled, true);
    assert.equal(definition.source, "default");
    assert.deepEqual(
      definition.states.map((state) => state.label),
      labels,
    );
    assert.equal(definition.states[0].state_group, "not_started");
    assert.equal(definition.states.at(-1).state_group, "closed");
  }
});

test("child ordinance presentation states map to existing agenda items", () => {
  const baptism = DEFAULT_TASK_TYPES.find(
    (item) => item.type === "child_baptism",
  );
  const blessing = DEFAULT_TASK_TYPES.find(
    (item) => item.type === "child_naming_blessing",
  );

  assert.equal(
    baptism.states.find((state) => state.state === "in_front_of_ward")
      .sunday_meeting_item_type,
    "member_welcome",
  );
  assert.equal(
    blessing.states.find((state) => state.state === "blessing")
      .sunday_meeting_item_type,
    "child_naming_blessing",
  );
});

test("one Aaronic Priesthood type makes the standard states available in settings", () => {
  const definition = DEFAULT_TASK_TYPES.find(
    (item) => item.type === "priesthood_aaronic",
  );
  assert.ok(definition);
  assert.deepEqual(
    definition.states.map(({ state }) => state),
    ["todo", "sustain", "confer_ordain", "record", "done"],
  );
  assert.ok(!DEFAULT_TASK_TYPES.some(({ type }) => type === "priesthood_aaronic_adult"));
});


test("all sustaining workflows use sustain while only ward sustainings map to Sunday business", () => {
  for (const [type, label, mapping] of [
    ["calling", "Sustain in front of ward", "sustain"],
    ["priesthood_aaronic", "Sustain", null],
    ["priesthood_melchizedek", "Sustain at stake conference", null],
  ]) {
    const definition = DEFAULT_TASK_TYPES.find(item => item.type === type);
    const sustaining = definition.states.filter(state => state.label.startsWith("Sustain"));
    assert.equal(sustaining.length, 1, type);
    assert.equal(sustaining[0].state, "sustain", type);
    assert.equal(sustaining[0].label, label, type);
    assert.equal(sustaining[0].sunday_meeting_item_type, mapping, type);
  }
});
