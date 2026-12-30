import assert from "node:assert/strict";
import test from "node:test";
import { addItemContent } from "./add-item-rules.ts";

test("a textless extra item stores no label text", () => {
  assert.equal(addItemContent("musical_number", "   "), null);
  assert.equal(addItemContent("custom_program", ""), null);
});

test("extra item content keeps trimmed user text and drops it for contentless types", () => {
  assert.equal(addItemContent("musical_number", "  Choir  "), "Choir");
  assert.equal(addItemContent("prayer", "Ignored"), null);
});
