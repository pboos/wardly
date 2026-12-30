import assert from "node:assert/strict";
import test from "node:test";
import { localToday } from "../sunday-meetings/calendar.ts";
import { isTaskHidden, isTaskOverdue, parseTaskDate, resolveHideUntil, TaskDateError } from "./dates.ts";

test("task dates accept calendar dates and clearing, and reject malformed or impossible dates", () => {
  for (const value of [null, ""]) assert.equal(parseTaskDate(value, "Due date"), null);
  assert.equal(parseTaskDate("2028-02-29", "Due date"), "2028-02-29");
  for (const value of ["2027-02-29", "2026-04-31", "2026-13-01", "2026-1-01", "2026-12-05T00:00:00Z", 1, undefined]) {
    assert.throws(() => parseTaskDate(value, "Due date"), (error) =>
      error instanceof TaskDateError && /Due date/.test(error.message) && ["notDate", "invalidDate"].includes(error.code));
  }
});

test("hide-until accepts exact dates and relative calendar days, weeks, and clamped months", () => {
  assert.equal(resolveHideUntil("", "2026-01-31"), null);
  assert.equal(resolveHideUntil("2026-12-05", "2026-01-31"), "2026-12-05");
  assert.equal(resolveHideUntil(" 5D ", "2026-01-31"), "2026-02-05");
  assert.equal(resolveHideUntil("2w", "2026-12-25"), "2027-01-08");
  assert.equal(resolveHideUntil("1m", "2026-01-31"), "2026-02-28");
  assert.equal(resolveHideUntil("1m", "2028-01-31"), "2028-02-29");
  assert.equal(resolveHideUntil("1m", "2026-12-31"), "2027-01-31");
  assert.equal(resolveHideUntil("10000d", "2026-01-31"), "2053-06-18");
  for (const input of ["0d", "-1w", "1.5m", "next week", "1y", "2026-02-30"]) {
    assert.throws(() => resolveHideUntil(input, "2026-01-31"));
  }
  assert.throws(() => resolveHideUntil("0d", "2026-01-31"), { code: "positiveAmount" });
  assert.throws(() => resolveHideUntil("2m", "9999-12-01"));
});

test("ward midnight reveals unfinished tasks and dates become overdue only the day after", () => {
  const now = new Date("2026-12-05T00:30:00Z");
  assert.equal(localToday("America/Los_Angeles", now), "2026-12-04");
  assert.equal(localToday("Europe/Zurich", now), "2026-12-05");
  const task = { completed_at: null, due_date: "2026-12-04", hide_until_date: "2026-12-05" };
  assert.equal(isTaskHidden(task, "2026-12-04"), true);
  assert.equal(isTaskHidden(task, "2026-12-05"), false);
  assert.equal(isTaskOverdue(task, "2026-12-04"), false);
  assert.equal(isTaskOverdue(task, "2026-12-05"), true);
  assert.equal(isTaskHidden({ ...task, completed_at: "2026-12-04" }, "2026-12-04"), false);
  assert.equal(isTaskOverdue({ ...task, completed_at: "2026-12-04" }, "2026-12-05"), false);
  assert.equal(isTaskHidden({ ...task, hide_until_date: null }, "2026-12-04"), false);
  assert.equal(isTaskOverdue({ ...task, due_date: null }, "2026-12-05"), false);
});
