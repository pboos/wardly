import test from "node:test";
import assert from "node:assert/strict";
import { isMyTask, isDelegatedOwnedTask } from "./relationships.ts";

test("Mine includes assigned and owned tasks once, comparing IDs", () => {
  const tasks = [
    { id: "assigned", owner_user_id: "other", assigned_user_id: "me" },
    { id: "owned", owner_user_id: "me", assigned_user_id: "other" },
    { id: "both", owner_user_id: "me", assigned_user_id: "me" },
    { id: "unassigned-owned", owner_user_id: "me", assigned_user_id: null },
    { id: "unowned-assigned", owner_user_id: null, assigned_user_id: "me" },
    { id: "neither", owner_user_id: "other", assigned_user_id: "other" },
    { id: "unassigned", owner_user_id: null, assigned_user_id: null },
  ];
  assert.deepEqual(tasks.filter((task) => isMyTask(task, "me")).map((task) => task.id),
    ["assigned", "owned", "both", "unassigned-owned", "unowned-assigned"]);
  assert.deepEqual(tasks.filter((task) => isDelegatedOwnedTask(task, "me")).map((task) => task.id),
    ["owned"]);
  assert.equal(isDelegatedOwnedTask(tasks[1], "other"), false);
});

test("reassignment removes non-owned tasks from Mine and mutes delegated owned tasks", () => {
  const assigned = { owner_user_id: "other", assigned_user_id: "me" };
  const owned = { owner_user_id: "me", assigned_user_id: "me" };
  assert.equal(isMyTask(assigned, "me"), true);
  assert.equal(isMyTask({ ...assigned, assigned_user_id: "other" }, "me"), false);
  const delegated = { ...owned, assigned_user_id: "other" };
  assert.equal(isMyTask(delegated, "me"), true);
  assert.equal(isDelegatedOwnedTask(delegated, "me"), true);
  const unassigned = { ...delegated, assigned_user_id: null };
  assert.equal(isMyTask(unassigned, "me"), true);
  assert.equal(isDelegatedOwnedTask(unassigned, "me"), false);
});
