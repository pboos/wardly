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
    assert.deepEqual(groups.map(group => [group.label, group.count]), [
      ["Deacons quorum", 2], ["Teachers quorum", 1],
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
