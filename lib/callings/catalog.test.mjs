import assert from "node:assert/strict";
import test from "node:test";
import { eligible, positionFor, positionKey, positionLabel, presets, singleton } from "./catalog.ts";

const imported = (organisation, group, title) => positionFor({ organisation, group, title, name: null, sustained: null });
const key = (...fields) => positionKey(imported(...fields));

test("English and German LCR titles resolve to the existing task roles", () => {
  assert.deepEqual(imported("Bischofschaft", "", "Gemeindesekretär"), {
    organisation: "bishopric", role: "ward_clerk",
  });
  assert.equal(key("Relief Society", "Relief Society Presidency", "Relief Society First Counselor"),
    key("Frauenhilfsvereinigung", "FHV-Präsidentschaft", "Erste Ratgeberin in der FHV-Leitung"));
  assert.deepEqual(imported("Die Kollegien des Aaronischen Priestertums (AP)",
    "Erwachsene Führungsverantwortliche im Lehrerkollegium", "Assistent des Beraters des Lehrerkollegiums"),
  { organisation: "aaronic_priesthood_quorums", quorum: "teachers", role: "specialist" });
});

test("derived Aaronic leadership rows never become independent positions", () => {
  assert.equal(imported("Aaronic Priesthood Quorums", "Presidency of the Aaronic Priesthood", "Bishop"), null);
  assert.equal(imported("Die Kollegien des Aaronischen Priestertums (AP)",
    "Präsidentschaft des Aaronischen Priestertums", "Zweiter Ratgeber in der Bischofschaft"), null);
  assert.equal(imported("Aaronic Priesthood Quorums", "Priests Quorum Presidency", "Priests Quorum President"), null);
  assert.deepEqual(imported("Bishopric", "", "Bishop"), { organisation: "bishopric", role: "bishop" });
});

test("class and subgroup identity survives report language changes", () => {
  const en = imported("Young Women", "Gatherers of Light Presidency", "Gatherers of Light President");
  const de = imported("Junge Damen", "Klassenpräsidentschaft der Jungen Damen des Lichts",
    "Präsidentin der Klasse „Junge Damen des Lichts“");
  assert.deepEqual(de, en);
  assert.equal(positionLabel(de), "Gatherers of Light President");
  assert.notEqual(positionKey(en), key("Young Women", "Young Women Presidency", "Young Women President"));

  assert.equal(key("Sunday School", "Kurs 12 Room: East", "Sunday School Teacher"),
    key("Sonntagsschule", "Kurs 12 Raum: East", "Sonntagsschullehrer"));
  assert.notEqual(key("Sunday School", "Kurs 12 Room: East", "Sunday School Teacher"),
    key("Sunday School", "Kurs 13 Room: East", "Sunday School Teacher"));
  assert.notEqual(key("Primary", "Primary Activities - Boys", "Valiant Activities Leader"),
    key("Primary", "PV-Aktivitäten – Mädchen", "PV-Aktivitätenbeauftragte(r)"));
});

test("custom titles use Other and preserve display text", () => {
  assert.deepEqual(imported("Primary", "Primary Presidency", "* Primary President – Volunteer"),
    { organisation: "other", title: "Primary President – Volunteer" });
  assert.notEqual(key("Primary", "Primary Presidency", "* Primary President"),
    key("Primary", "Primary Presidency", "Primary President"));
  assert.equal(key("Other Callings", "Music", "Choir Accompanist"),
    key("Sonstige Berufungen", "Musik", "Organist für den Chor"));
  assert.notEqual(key("Sonstige Berufungen", "Musik", "Organist für den Chor"),
    key("Sonstige Berufungen", "Musik", "Organist"));
});

test("presets start with presidents and repeatable assignments keep one position key", () => {
  const values = presets();
  assert.equal(values[0].role, "bishop");
  assert.equal(new Set(values.map(positionKey)).size, values.length);
  const adviser = imported("Aaronic Priesthood Quorums", "Deacons Quorum Adult Leaders", "Deacons Quorum Adviser");
  assert.equal(singleton(adviser), false);
  assert.equal(singleton(imported("Young Women", "Young Women Presidency", "Young Women President")), true);
  assert.equal(singleton(imported("Young Single Adult", "", "Young Single Adult Leader")), false);
});

test("eligibility uses the ward calendar year and separates youth leaders from adult advisers", () => {
  const today = "2026-01-01";
  const member = (gender, birth, moved = false) => ({
    id: "sample", first: "Test", last: "Member", gender, birth, moved, excluded: ["tag"],
  });
  const deacons = imported("Aaronic Priesthood Quorums", "Deacons Quorum Presidency", "Deacons Quorum President");
  const adviser = imported("Aaronic Priesthood Quorums", "Deacons Quorum Adult Leaders", "Deacons Quorum Adviser");
  const yw = imported("Young Women", "Gatherers of Light Presidency", "Gatherers of Light President");
  const teacher = imported("Primary", "Sunbeams", "Primary Teacher");
  assert.equal(eligible(deacons, member("m", "2014-12-31"), today), true);
  assert.equal(eligible(deacons, member("m", "2012-12-31"), today), false);
  assert.equal(eligible(deacons, member("f", "2014-12-31"), today), false);
  assert.equal(eligible(adviser, member("m", "2014-12-31"), today), false);
  assert.equal(eligible(adviser, member("m", "2008-12-31"), today), true);
  assert.equal(eligible(yw, member("f", "2008-12-31"), today), true);
  assert.equal(eligible(yw, member("f", "2007-12-31"), today), false);
  assert.equal(eligible(teacher, member("f", null), today), false);
  assert.equal(eligible(teacher, member("f", null, true), today), false);
});

test("Young Women presidency eligibility changes in January, including December birthdays", () => {
  for (const [group, start, end] of [["Builders of Faith", 12, 13], ["Messengers of Hope", 14, 15], ["Gatherers of Light", 16, 18]]) {
    const president = { organisation: "young_women", group, role: "president" };
    const girl = age => ({ gender: "f", birth: `${2027 - age}-12-31`, moved: false });
    assert.equal(eligible(president, girl(start), "2026-12-31"), false);
    assert.equal(eligible(president, girl(start), "2027-01-01"), true);
    assert.equal(eligible(president, girl(end), "2027-12-31"), true);
    assert.equal(eligible(president, girl(end + 1), "2027-01-01"), false);
    assert.equal(eligible({...president, role:"adviser"}, girl(start), "2027-01-01"), false);
    assert.equal(eligible({...president, role:"adviser"}, girl(30), "2027-01-01"), true);
  }
});
