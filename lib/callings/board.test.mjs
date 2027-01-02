import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { createTranslator } from "next-intl";
import { boardView, changeCards, memberGroups, sections } from "../../app/callings/board-view.ts";
import { shortPositionLabel } from "./labels.ts";
import { organisations } from "../tasks/calling-details.ts";

const messages = JSON.parse(readFileSync(new URL("../../messages/en.json", import.meta.url), "utf8"));
const en = createTranslator({ locale: "en", messages });
const shortTitle = (position) => shortPositionLabel(position, en);

test("the chart keeps each presidency and its subgroups together, with one bishop assignment", () => {
  const yw = "young_women";
  const ap = "aaronic_priesthood_quorums";
  const rows = [
    { organisation: yw, role: "adviser", group: "Gatherers of Light" },
    { organisation: yw, role: "president", group: "Builders of Faith" },
    { organisation: yw, role: "president", group: "Gatherers of Light" },
    { organisation: yw, role: "adult_secretary" },
    { organisation: yw, role: "adult_president" },
    { organisation: ap, quorum: "teachers", role: "president" },
    { organisation: ap, quorum: "priests", role: "first_assistant" },
    { organisation: "other", group: "Music", title: "Organist" },
    { organisation: "other", group: "Facilities", title: "Coordinator" },
    { organisation: "bishopric", role: "bishop" },
  ];
  const current = rows.map(position => ({
    position, memberId: position.role === "bishop" ? "bishop" : null, sustained: null,
  }));
  const { cards, serving } = boardView({ current, members: [] }, null);
  assert.deepEqual(cards.map(card => card.organisation), ["bishopric", ap, yw, "other"]);
  assert.deepEqual(cards[2].groups.map(group => group.label), ["", "Gatherers of Light", "Builders of Faith"]);
  assert.deepEqual(cards[2].groups[0].rows.map(row => shortTitle(row.position)), ["President", "Secretary"]);
  assert.deepEqual(cards[2].groups[1].rows.map(row => shortTitle(row.position)), ["President", "Adviser"]);
  assert.deepEqual(cards[1].groups.map(group => group.label), ["Priests quorum", "Teachers quorum"]);
  assert.equal(cards[1].groups[0].rows[0].mirrored, true);
  assert.equal(cards[1].groups[0].rows[0].memberId, "bishop");
  assert.equal(serving.get("bishop").length, 1);
  assert.deepEqual(cards[3].groups.map(group => group.label).sort(), ["Facilities", "Music"]);
  for (const card of cards) assert.equal(card.color, organisations.find(o => o.value === card.organisation).color);
  assert.equal(new Set(organisations.map(o => o.color)).size, organisations.length);
});

test("the picker uses the same placement as the chart, even when a subgroup has several positions", () => {
  const position = { organisation: "aaronic_priesthood_quorums", quorum: "teachers" };
  const choices = sections([{ ...position, role: "president" }, { ...position, title: "Custom" }]);
  assert.equal(choices.length, 1);
  assert.deepEqual(choices[0].placement, { quorum: "teachers" });
  assert.deepEqual(choices[0].age, { min: 14, max: 15 });
  const group = sections([{ organisation: "primary", group: "Sunbeams", role: "teacher" }]);
  assert.deepEqual(group[0].placement, { group: "Sunbeams" });
  assert.equal(group[0].age, undefined);
});

test("the changes chart includes each proposal once with its review status and no unrelated positions", () => {
  const bishop = { organisation: "bishopric", role: "bishop" };
  const music = { organisation: "other", group: "Music", title: "Organist" };
  const current = [
    { position: bishop, memberId: "old", sustained: null },
    { position: music, memberId: "already", sustained: null },
    { position: { organisation: "primary", role: "teacher" }, memberId: null, sustained: null },
  ];
  const variant = { year: 2027, changes: [
    { id: "1", position: bishop, memberId: "old", kind: "release" },
    { id: "2", position: bishop, memberId: "new", kind: "call" },
    { id: "3", position: music, memberId: "already", kind: "call" },
    { id: "4", position: music, memberId: "unexpected", kind: "release", replaced: true },
  ] };
  const members = [{ id: "new", birth: "1970-01-01", gender: "m" }];
  const data = boardView({ current, members }, variant);
  const cards = changeCards(data.changes);
  assert.deepEqual(cards.map(card => card.organisation), ["bishopric", "other"]);
  assert.equal(cards[1].groups[0].label, "Music");
  assert.deepEqual(cards.flatMap(c => c.groups.flatMap(g => g.rows.map(r => [r.change.id, r.state]))),
    [["1", "pending"], ["2", "pending"], ["4", "conflict"], ["3", "fulfilled"]]);
  assert.deepEqual(changeCards([]), []);
});

test("member groups show year-end ages, exclude children and keep tagged members separate", () => {
  const member = (id, birth, hidden = false) => ({
    id, first: id, last: "Member", birth, gender: "m", excluded: hidden ? ["Hidden"] : [],
  });
  const members = [
    member("Adult", "1974-10-12"), member("Youth", "2014-12-31"), member("Next", "2015-01-01"),
    member("Child", "2016-04-20", true), member("Tagged", "1991-05-31", true),
    member("Unknown", null), { ...member("Moved", "1981-03-05"), moved: true },
  ];
  const position = { organisation: "other", title: "Helper" };
  const current = ["Adult", "Tagged"].map(memberId => ({ position, memberId, sustained: null }));
  const data = boardView({ members, current }, null);
  const groups = (year, search = "", role) => memberGroups(data, year + "-01-01", search, role)
    .map(g => [g.id, g.members.map(({ member, age }) => [member.id, age])]);
  assert.deepEqual(groups(2026), [
    ["available", [["Unknown", null], ["Youth", 12]]],
    ["serving", [["Adult", 52]]],
    ["hidden", [["Tagged", 35]]],
  ]);
  assert.deepEqual(groups(2026, "member tagged"), [["hidden", [["Tagged", 35]]]]);
  assert.deepEqual(groups(2026, "Child"), []);
  assert.deepEqual(groups(2026, "Next", position), []);
  const deacons = { organisation: "aaronic_priesthood_quorums", quorum: "deacons", role: "president" };
  assert.deepEqual(groups(2027, "", deacons), [["available", [["Next", 12], ["Youth", 13]]]]);
  assert.deepEqual(groups(2026, "", { organisation: "bishopric", role: "bishop" }), [
    ["serving", [["Adult", 52]]], ["hidden", [["Tagged", 35]]],
  ]);
});
