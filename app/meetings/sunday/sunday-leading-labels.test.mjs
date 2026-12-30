import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  SUNDAY_MEETING_ITEM_TYPES,
  SUNDAY_MEETING_SECTIONS,
  SUNDAY_MEETING_TYPES,
} from "@/lib/sunday-meetings/types";
import { standardAgendaForMeeting } from "@/lib/sunday-meetings/templates";

const english = JSON.parse(
  readFileSync(new URL("../../../messages/en.json", import.meta.url), "utf8"),
).sundayMeetings;

function assertNiceLabels(group, keys) {
  assert.ok(english?.[group], `sundayMeetings.${group} must exist`);
  for (const key of keys) {
    const label = english[group][key];
    assert.equal(typeof label, "string", `${group}.${key} must have a label`);
    assert.ok(label.trim().length > 0, `${group}.${key} must be non-empty`);
    assert.ok(!label.includes("_"), `${group}.${key} must not be the raw enum: ${label}`);
  }
}

test("every meeting section, item type, slot and meeting type has a message", () => {
  const slots = new Set(
    SUNDAY_MEETING_TYPES.flatMap((type) =>
      standardAgendaForMeeting(type).map((entry) => entry.slot),
    ),
  );
  assertNiceLabels("sections", SUNDAY_MEETING_SECTIONS);
  assertNiceLabels("items", SUNDAY_MEETING_ITEM_TYPES);
  assertNiceLabels("slots", [...slots]);
  assertNiceLabels("meetingTypes", SUNDAY_MEETING_TYPES);
});
