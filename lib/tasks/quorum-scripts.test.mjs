import assert from "node:assert/strict";
import test from "node:test";
import { leadingCopy } from "../sunday-meetings/leading-copy.ts";
import { buildQuorumScripts } from "./quorum-scripts.ts";

function calling(name, quorum, role, hideUntil = null) {
  return {
    member_first_name: name, member_last_name: "Example", title: role,
    state: "sustain", completed_at: null, hide_until_date: hideUntil,
    details: { kind: "calling", organisation: "aaronic_priesthood_quorums", quorum, role },
  };
}

for (const language of ["en", "de"]) {
  test(`${language}: manual elders quorum callings show the title or flag missing details`, () => {
    const details = { kind: "calling", organisation: "elders_quorum" };
    const groups = buildQuorumScripts([
      { ...calling("Alex"), details, title: "Service coordinator" },
      { ...calling("Sam"), details, title: null },
    ], "2027-01-10", language);
    assert.equal(groups.length, 1);
    assert.equal(groups[0].label, "Elders quorum");
    assert.equal(groups[0].quorum, "elders");
    const { rows } = groups[0].paragraphs.find(p => p.kind === "list");
    assert.equal(rows[0].map(span => span.text).join(""), "Alex Example: Service coordinator");
    assert.deepEqual(rows[1].at(-1), { kind: "missing", text: leadingCopy(language).copy.missingDetail });
  });

  test(`${language}: each quorum gets one vote for its visible youth callings`, () => {
    const { copy } = leadingCopy(language);
    const groups = buildQuorumScripts([
      calling("Alex", "deacons", "president"),
      calling("Sam", "teachers", "secretary"),
      calling("Kim", "deacons", "adviser"),
      calling("Chris", "deacons", "secretary", "2027-01-10"),
      calling("Lee", "deacons", "first_counselor", "2027-01-11"),
      { ...calling("Morgan", "teachers", "president"), state: "announce" },
    ], "2027-01-10", language);
    assert.deepEqual(groups.map(group => [group.label, group.quorum, group.count]), [
      ["Deacons quorum", "deacons", 2], ["Teachers quorum", "teachers", 1],
    ]);
    const names = groups.map(({ paragraphs }) => {
      const lines = paragraphs.filter(p => p.kind === "spoken").map(p => p.spans.map(s => s.text).join(""));
      assert.deepEqual(lines, [copy.callingSustainIntro, copy.sustainVote, copy.opposed, copy.voteThanks]);
      return paragraphs.filter(p => p.kind === "list").flatMap(p => p.rows.map(row => row.map(s => s.text).join("")));
    });
    assert.deepEqual(names, [
      ["Alex Example: president", "Chris Example: secretary"],
      ["Sam Example: secretary"],
    ]);
  });
}
