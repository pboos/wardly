import assert from "node:assert/strict";
import test from "node:test";
import en from "../../messages/en.json" with { type: "json" };
import { SUGGESTIONS } from "./suggestions.ts";

test("every catalog suggestion has English title and detail messages", () => {
  const items = en.leadershipMeetings.catalog.items;
  for (const { key } of SUGGESTIONS) {
    assert.equal(typeof items[key]?.title, "string", `${key}.title`);
    assert.equal(typeof items[key]?.detail, "string", `${key}.detail`);
  }
  assert.deepEqual(
    Object.keys(items).sort(),
    SUGGESTIONS.map(({ key }) => key).sort(),
  );
});
