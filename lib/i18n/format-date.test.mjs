import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { UI_LOCALES } from "./locales.ts";
import {
  formatCalendarDate,
  formatInstant,
  formatTime,
  uses12HourClock,
} from "./format-date.ts";

const instant = new Date("2026-12-27T09:05:00Z");
const zurich = "Europe/Zurich";

test("clock times use plain spaces so server and client render the same text", () => {
  const time = formatTime(instant, "en", "auto", zurich);
  assert.equal(time, "10:05 AM");
  assert.equal(formatTime(instant, "de", "auto", zurich), "10:05");
});

test("auto calendar date follows the locale's numeric date", () => {
  assert.equal(
    formatCalendarDate("2026-12-27", { locale: "de", dateFormat: "auto" }),
    "27.12.2026",
  );
  assert.equal(
    formatCalendarDate("2026-12-27", { locale: "fr", dateFormat: "auto" }),
    "27/12/2026",
  );
  assert.equal(
    formatCalendarDate("2026-12-27", { locale: "en", dateFormat: "auto" }),
    "12/27/2026",
  );
});

test("yyyy-MM-dd is the same for every locale", () => {
  for (const locale of UI_LOCALES) {
    assert.equal(
      formatCalendarDate("2026-12-27", { locale, dateFormat: "yyyy-MM-dd" }),
      "2026-12-27",
    );
  }
});

test("explicit patterns override the locale's order", () => {
  assert.equal(
    formatCalendarDate("2026-03-04", { locale: "en", dateFormat: "dd.MM.yyyy" }),
    "04.03.2026",
  );
  assert.equal(
    formatCalendarDate("2026-03-04", { locale: "de", dateFormat: "MM/dd/yyyy" }),
    "03/04/2026",
  );
});

test("long style spells out the weekday and month", () => {
  assert.equal(
    formatCalendarDate("2026-12-27", {
      locale: "de",
      dateFormat: "auto",
      style: "long",
    }),
    "Sonntag, 27. Dezember 2026",
  );
});

test("calendar dates do not shift with the server time zone", () => {
  const moduleUrl = new URL("./format-date.ts", import.meta.url).href;
  const script = `
    const { formatCalendarDate } = await import(${JSON.stringify(moduleUrl)});
    process.stdout.write(JSON.stringify([
      formatCalendarDate("2026-12-27", { locale: "de", dateFormat: "auto" }),
      formatCalendarDate("2026-12-27", { locale: "en", dateFormat: "auto", style: "long" }),
    ]));
  `;
  const run = (tz) => {
    const result = spawnSync(
      process.execPath,
      ["--experimental-strip-types", "--input-type=module", "-e", script],
      {
        cwd: fileURLToPath(new URL("../..", import.meta.url)),
        env: { ...process.env, TZ: tz },
        encoding: "utf8",
      },
    );
    assert.equal(result.status, 0, result.stderr);
    return JSON.parse(result.stdout);
  };
  const auckland = run("Pacific/Auckland");
  const losAngeles = run("America/Los_Angeles");
  assert.deepEqual(auckland, losAngeles);
  assert.deepEqual(auckland, ["27.12.2026", "Sunday, December 27, 2026"]);
});

test("instants use the ward time zone and a 24-hour clock", () => {
  assert.equal(
    formatInstant(instant, {
      locale: "de",
      dateFormat: "auto",
      timeZone: zurich,
      withTime: true,
    }),
    "27.12.2026, 10:05",
  );
  assert.equal(
    formatInstant(instant, {
      locale: "en",
      dateFormat: "dd/MM/yyyy",
      timeZone: zurich,
      withTime: true,
    }),
    "27/12/2026, 10:05",
  );
});

test("US-style English uses a 12-hour clock", () => {
  const formatted = formatInstant(instant, {
    locale: "en",
    dateFormat: "MM/dd/yyyy",
    timeZone: zurich,
    withTime: true,
  });
  assert.equal(formatted, "12/27/2026, 10:05 AM");
  assert.ok(formatted.endsWith("10:05 AM"));
});

test("instants without time return only the date in the ward time zone", () => {
  const lateEvening = new Date("2026-12-27T23:30:00Z");
  assert.equal(
    formatInstant(lateEvening, { locale: "de", dateFormat: "auto", timeZone: zurich }),
    "28.12.2026",
  );
  assert.equal(
    formatInstant(lateEvening, {
      locale: "de",
      dateFormat: "auto",
      timeZone: zurich,
      withTime: false,
    }),
    "28.12.2026",
  );
});

test("12-hour clock only for English with US-style dates", () => {
  assert.equal(uses12HourClock("en", "auto"), true);
  assert.equal(uses12HourClock("en", "MM/dd/yyyy"), true);
  assert.equal(uses12HourClock("en", "dd/MM/yyyy"), false);
  assert.equal(uses12HourClock("de", "MM/dd/yyyy"), false);
  assert.equal(uses12HourClock("fr", "auto"), false);
});
