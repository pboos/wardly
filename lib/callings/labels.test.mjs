import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createTranslator } from "next-intl";
import { positionLabel, presets } from "./catalog.ts";
import { organisationHeading, organisationLabel, positionName, sectionLabel, shortPositionLabel } from "./labels.ts";

function translator(locale) {
  const url = new URL(`../../messages/${locale}.json`, import.meta.url);
  return createTranslator({ locale, messages: JSON.parse(readFileSync(url, "utf8")) });
}

const de = translator("de");
const en = translator("en");

test("built-in organisations and roles use the official German terms", () => {
  assert.equal(organisationLabel("bishopric", de), "Bischofschaft");
  assert.equal(organisationLabel("relief_society", de), "Frauenhilfsvereinigung");
  assert.equal(organisationHeading("aaronic_priesthood_quorums", de), "Aaronisches Priestertum");
  assert.equal(positionName({ organisation: "bishopric", role: "ward_clerk" }, de), "Gemeindeschreiber");
  assert.equal(positionName({ organisation: "aaronic_priesthood_quorums", quorum: "teachers", role: "president" }, de),
    "Präsident des Lehrerkollegiums");
  assert.equal(sectionLabel({ quorum: "deacons" }, de), "Diakonskollegium");
});

test("short labels follow the organisation's gender", () => {
  assert.equal(shortPositionLabel({ organisation: "relief_society", role: "president" }, de), "Präsidentin");
  assert.equal(shortPositionLabel({ organisation: "elders_quorum", role: "president" }, de), "Präsident");
  assert.equal(shortPositionLabel({ organisation: "young_women", role: "adult_secretary" }, de), "Sekretärin");
  assert.equal(shortPositionLabel({ organisation: "primary", role: "teacher" }, de), "Lehrkraft");
  assert.equal(shortPositionLabel({ organisation: "bishopric", role: "bishop" }, de), "Bischof");
});

test("ward titles and unknown groups are kept, built-in groups are translated", () => {
  assert.equal(positionName({ organisation: "other", group: "Music", title: "Organist" }, de), "Organist (Musik)");
  assert.equal(positionName({ organisation: "other", group: "Chor", title: "Chorleiter" }, de), "Chorleiter (Chor)");
  assert.equal(shortPositionLabel({ organisation: "other", title: "Organist" }, de), "Organist");
  assert.equal(positionName({ organisation: "young_women", role: "president", group: "Builders of Faith" }, de),
    "Präsidentin (Junge Damen des Glaubens)");
});

test("English display names match the catalogue labels outside Young Women classes", () => {
  for (const position of presets().filter((p) => !p.group)) {
    assert.equal(positionName(position, en), positionLabel(position));
  }
});
