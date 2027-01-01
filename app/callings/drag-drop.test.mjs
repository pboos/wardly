import assert from "node:assert/strict";
import test from "node:test";
import { boardView } from "./board-view.ts";
import { acceptsDrop, dropCommand } from "./drag-drop.ts";

const president = { organisation: "relief_society", role: "president" };
const teacher = { organisation: "primary", role: "teacher" };
const today = "2027-01-01";
const member = (id, options = {}) => ({
  id, first: id, last: "Member", gender: "f", birth: "1980-05-01", moved: false, excluded: [], ...options,
});
const proposed = { id: "c1", position: teacher, kind: "call", memberId: "mover", replaced: null, pray: false, memo: "", task: null };
const board = {
  today,
  revision: 1,
  members: [member("holder"), member("mover"), member("free"), member("youth", { birth: "2014-01-01" })],
  current: [
    { position: president, memberId: "holder", sustained: "2024-01-01" },
    { position: teacher, memberId: null, sustained: null },
  ],
  variants: [{ id: "v", name: "Plan", year: 2027, changes: [proposed] }],
};
const data = boardView(board, board.variants[0]);
const rows = data.cards.flatMap((card) => card.groups.flatMap((group) => group.rows));
const presidentRow = rows.find((row) => row.position.role === "president");
const moverRow = rows.find((row) => row.memberId === "mover");
const drop = (source, target, copy = false) => dropCommand(data, today, "v", source, target, copy);

test("dropping a member on a calling plans a call that replaces the holder", () => {
  assert.deepEqual(drop({ type: "member", memberId: "free" }, { type: "row", row: presidentRow }), {
    action: "plan", kind: "call", variantId: "v", position: president, memberId: "free", replaceId: "holder",
  });
});

test("ineligible members, the same holder and proposed seats reject the drop", () => {
  assert.equal(acceptsDrop(data, today, { type: "member", memberId: "youth" }, { type: "row", row: presidentRow }), false);
  assert.equal(acceptsDrop(data, today, { type: "member", memberId: "holder" }, { type: "row", row: presidentRow }), false);
  assert.equal(acceptsDrop(data, today, { type: "member", memberId: "free" }, { type: "row", row: moverRow }), false);
  assert.equal(drop({ type: "member", memberId: "youth" }, { type: "row", row: presidentRow }), null);
});

test("moving a proposed call resets it and plans the new call atomically; Ctrl/Alt copies", () => {
  const call = {
    action: "plan", kind: "call", variantId: "v", position: president, memberId: "mover", replaceId: "holder",
  };
  assert.deepEqual(drop({ type: "row", row: moverRow }, { type: "row", row: presidentRow }), {
    action: "batch", steps: [{ action: "reset", changeId: "c1" }, call],
  });
  assert.deepEqual(drop({ type: "row", row: moverRow }, { type: "row", row: presidentRow }, true), call);
});

test("dropping a row on the member list resets its change or releases the holder", () => {
  assert.deepEqual(drop({ type: "row", row: moverRow }, { type: "pool" }), { action: "reset", changeId: "c1" });
  assert.deepEqual(drop({ type: "row", row: presidentRow }, { type: "pool" }), {
    action: "plan", kind: "release", variantId: "v", position: president, memberId: "holder",
  });
  assert.equal(drop({ type: "member", memberId: "free" }, { type: "pool" }), null);
});
