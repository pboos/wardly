import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { UI_LOCALES } from "./locales.ts";
import { englishFallback, loadMessages, mergeWithEnglish } from "./messages.ts";

function readMessages(locale) {
  const url = new URL(`../../messages/${locale}.json`, import.meta.url);
  return JSON.parse(readFileSync(url, "utf8"));
}

function flatten(object, prefix = "") {
  const entries = {};
  for (const [key, value] of Object.entries(object)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === "object") {
      Object.assign(entries, flatten(value, path));
    } else {
      entries[path] = value;
    }
  }
  return entries;
}

// ICU argument names, e.g. "{count, plural, one {# by {name}}}" -> count, name.
// Quoted literals ('{text}') are skipped; plural/select branch bodies are not arguments.
const ARGUMENT =
  /^\{\s*([A-Za-z_]\w*)\s*(?:,\s*(number|date|time|plural|select|selectordinal)\b|\})/;

function argumentNames(message) {
  const names = new Set();
  // Each open brace is an argument, or a branch body when it directly follows a plural/select.
  const stack = [];
  for (let i = 0; i < message.length; i += 1) {
    if (message[i] === "'") {
      const end = message.indexOf("'", i + 1);
      if (end > i + 1) i = end;
      continue;
    }
    if (message[i] === "}") {
      stack.pop();
      continue;
    }
    if (message[i] !== "{") continue;
    if (stack.at(-1) === "branches") {
      stack.push("body");
      continue;
    }
    const match = ARGUMENT.exec(message.slice(i));
    if (match) names.add(match[1]);
    stack.push(/^(plural|select|selectordinal)$/.test(match?.[2] ?? "") ? "branches" : "argument");
  }
  return [...names].sort();
}

const english = flatten(readMessages("en"));

for (const locale of UI_LOCALES) {
  const messages = flatten(readMessages(locale));

  test(`${locale} has the same message keys as en`, () => {
    assert.deepEqual(Object.keys(messages).sort(), Object.keys(english).sort());
  });

  test(`${locale} uses the same ICU arguments as en`, () => {
    for (const [key, value] of Object.entries(english)) {
      if (!(key in messages)) continue;
      assert.deepEqual(
        argumentNames(String(messages[key])),
        argumentNames(String(value)),
        `${locale}: ${key}`,
      );
    }
  });

  test(`${locale} has no empty messages`, () => {
    for (const [key, value] of Object.entries(messages)) {
      assert.equal(typeof value, "string", `${locale}: ${key}`);
      assert.notEqual(value.trim(), "", `${locale}: ${key}`);
    }
  });

  test(`${locale} pluralizes every count argument`, () => {
    for (const [key, value] of Object.entries(messages)) {
      assert.doesNotMatch(String(value), /\{\s*count\s*\}/, `${locale}: ${key}`);
    }
  });
}

test("englishFallback returns the English message for a namespaced key", () => {
  assert.equal(englishFallback("save", "common"), readMessages("en").common.save);
});

test("englishFallback accepts a full dotted key without namespace", () => {
  assert.equal(englishFallback("common.cancel"), readMessages("en").common.cancel);
});

test("englishFallback returns the dotted key when the message is unknown", () => {
  assert.equal(englishFallback("missing", "common"), "common.missing");
  assert.equal(englishFallback("nope"), "nope");
});

test("loadMessages fills a key missing from a translation with English", async () => {
  const english = readMessages("en");
  const merged = mergeWithEnglish({ common: { save: "Speichern" } });
  assert.equal(merged.common.save, "Speichern");
  assert.equal(merged.common.cancel, english.common.cancel);
  const german = await loadMessages("de");
  assert.equal(german.common.save, readMessages("de").common.save);
});

test("argumentNames detects nested ICU arguments", () => {
  assert.deepEqual(
    argumentNames("{count, plural, one {# by {name}} other {# items}}"),
    ["count", "name"],
  );
  assert.deepEqual(argumentNames("Hello {name}, '{literal}'"), ["name"]);
  assert.deepEqual(
    argumentNames("{ordinal, select, first {First} other {Last}} {weekdayKey, select, other {{weekday}}}"),
    ["ordinal", "weekday", "weekdayKey"],
  );
});
