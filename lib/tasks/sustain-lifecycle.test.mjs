import assert from "node:assert/strict";
import test from "node:test";
import { loadTaskTypes } from "./loader.ts";
import { canConfigureSustain } from "./sustain.ts";
import { getNextState, getPreviousState } from "./utils.ts";

function typeRow(type, sustainBy) {
  return {
    type,
    name: `Override ${type}`,
    name_short: "T",
    color: "#123456",
    configuration: JSON.stringify({ sustainBy, durationMinutes: 15 }),
    enabled: true,
  };
}

function loadTypes(typeRows = [], stateRows = [], assignmentRows = []) {
  return loadTaskTypes("ward", {
    task_type: { findMany: async () => typeRows },
    task_type_state: { findMany: async () => stateRows },
    task_type_state_assignment: { findMany: async () => assignmentRows },
  });
}

test("configured audiences change order, progress, and Sunday eligibility while retaining state assignments", async () => {
  const types = await loadTypes(
    [
      typeRow("calling_aaronic", "ward"),
      typeRow("priesthood_aaronic", "quorum"),
    ],
    [],
    [
      {
        task_type: "calling_aaronic",
        state: "set_apart",
        assign_to_user_id: "assigned-user",
        assign_to_owner: false,
      },
      {
        task_type: "priesthood_aaronic",
        state: "sustain",
        assign_to_user_id: null,
        assign_to_owner: true,
      },
    ],
  );
  const calling = types.find((item) => item.type === "calling_aaronic");
  assert.equal(canConfigureSustain(calling), true);
  assert.equal(calling.configuration.sustainBy, "ward");
  assert.equal(calling.configuration.durationMinutes, 15);
  assert.deepEqual(
    calling.states.map(({ state, order_index, progress_percentage }) => [
      state,
      order_index,
      Math.round(progress_percentage * 100),
    ]),
    [
      ["todo", 0, 0],
      ["talk_to_person", 1, 20],
      ["sustain", 2, 40],
      ["set_apart", 3, 60],
      ["record", 4, 80],
      ["done", 5, 100],
    ],
  );
  const setApart = getNextState(calling, "sustain");
  assert.equal(setApart.state, "set_apart");
  assert.equal(setApart.assign_to_user_id, "assigned-user");
  const callingVote = getPreviousState(calling, "set_apart");
  assert.equal(callingVote.label, "Sustain · Ward");
  assert.equal(callingVote.sunday_meeting_item_type, "sustain");

  const youth = types.find((item) => item.type === "priesthood_aaronic");
  assert.equal(canConfigureSustain(youth), true);
  assert.equal(youth.configuration.sustainBy, "quorum");
  assert.deepEqual(
    youth.states.map(({ state, sunday_meeting_item_type }) => [state, sunday_meeting_item_type]),
    [
      ["todo", null],
      ["sustain", null],
      ["confer_ordain", null],
      ["record", null],
      ["done", null],
    ],
  );
  const youthVote = getNextState(youth, "todo");
  assert.equal(youthVote.label, "Sustain · Quorum");
  assert.equal(youthVote.assign_to_owner, true);
});

test("invalid audiences and fixed or custom type overrides fall back to their existing workflows", async () => {
  const types = await loadTypes([
    typeRow("calling_aaronic", "stake"),
    typeRow("priesthood_aaronic", "Wards"),
    typeRow("calling", "quorum"),
    typeRow("priesthood_aaronic_adult", "quorum"),
    typeRow("priesthood_melchizedek", "ward"),
    typeRow("custom", "quorum"),
  ]);

  for (const [key, audience, canConfigure, label] of [
    ["calling_aaronic", "quorum", true, "Sustain · Quorum"],
    ["priesthood_aaronic", "ward", true, "Sustain · Ward"],
    ["calling", "ward", false, "Sustain · Ward"],
    ["priesthood_aaronic_adult", "ward", false, "Sustain · Ward"],
    ["priesthood_melchizedek", "stake", false, "Sustain · Stake"],
    ["custom", undefined, false, undefined],
  ]) {
    const type = types.find((item) => item.type === key);
    assert.equal(type.configuration.sustainBy, audience, key);
    assert.equal(canConfigureSustain(type), canConfigure, key);
    assert.equal(type.states.find((state) => state.state === "sustain")?.label, label, key);
  }
});

test("stored workflows retain their labels, state keys, and mappings", async () => {
  const type = "calling_aaronic";
  const aaronic = (await loadTypes(
    [typeRow(type, "ward")],
    [
      {
        id: "stored-sustain",
        task_type: type,
        state: "sustain",
        label: "Local sustaining",
        color: "#695ace",
        order_index: 7,
        state_group: "active",
        sunday_meeting_item_type: "sustain",
      },
      {
        id: "stored-inform",
        task_type: type,
        state: "in_front_of_ward",
        label: "Local notice",
        color: "#189cee",
        order_index: 8,
        state_group: "active",
        sunday_meeting_item_type: "priesthood_aaronic_inform",
      },
    ],
  )).find((item) => item.type === type);

  assert.equal(canConfigureSustain(aaronic), false);
  assert.deepEqual(
    aaronic.states.map(({ id, state, label, order_index, sunday_meeting_item_type }) => [
      id,
      state,
      label,
      order_index,
      sunday_meeting_item_type,
    ]),
    [
      ["stored-sustain", "sustain", "Local sustaining", 7, "sustain"],
      ["stored-inform", "in_front_of_ward", "Local notice", 8, "priesthood_aaronic_inform"],
    ],
  );
});
