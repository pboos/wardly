import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import Database from "better-sqlite3";

const migrations = new URL("../../prisma/migrations/", import.meta.url);
const migration = "20261128130000_sustain";
const sql = readFileSync(new URL(`${migration}/migration.sql`, migrations), "utf8");

function database() {
  const db = new Database(":memory:");
  for (const name of readdirSync(migrations).filter((name) => /^\d/.test(name) && name < migration).sort()) {
    db.exec(readFileSync(new URL(`${name}/migration.sql`, migrations), "utf8"));
  }
  return db;
}

function seed(db, ward, states = [], assignments = []) {
  db.prepare("INSERT INTO ward (id, name) VALUES (?, ?)").run(ward, ward);
  db.prepare("INSERT INTO user (id, ward_id, email, name) VALUES (?, ?, ?, ?)").run(ward, ward, `${ward}@example.test`, ward);
  db.prepare("INSERT INTO task (id, ward_id, type, title, state) VALUES (?, ?, 'calling', 'Calling', 'in_front_of_ward')").run(ward, ward);
  for (const [state, itemType] of states) {
    db.prepare("INSERT INTO task_type_state (id, ward_id, task_type, state, label, sunday_meeting_item_type) VALUES (?, ?, 'calling', ?, ?, ?)")
      .run(`${ward}-${state}`, ward, state, state, itemType);
  }
  for (const state of assignments) {
    db.prepare("INSERT INTO task_type_state_assignment (ward_id, task_type, state, assign_to_user_id) VALUES (?, 'calling', ?, ?)").run(ward, state, ward);
  }
}

function renamed(row, field, oldValue, newValue) {
  return { ...row, [field]: row[field] === oldValue ? newValue : row[field] };
}

test("sustain migration preserves records while renaming default and explicitly sustaining calling workflows", () => {
  const db = database();
  try {
    seed(db, "default", [], ["in_front_of_ward"]);
    seed(db, "custom", [["in_front_of_ward", "calling_sustain"], ["done", null]], ["in_front_of_ward"]);
    seed(db, "current", [["in_front_of_ward", "sustain"]]);
    seed(db, "assignment-collision", [], ["in_front_of_ward", "sustain"]);
    db.exec("UPDATE task_type_state_assignment SET assign_to_user_id = NULL WHERE ward_id = 'assignment-collision' AND state = 'sustain'");
    seed(db, "label", [["in_front_of_ward", null]]);
    db.exec("UPDATE task_type_state SET label = 'Sustain in front of ward' WHERE ward_id = 'label'");
    db.exec(`
      INSERT INTO sunday_meeting (id, ward_id, date, type) VALUES ('meeting', 'default', '2026-11-29', 'sacrament');
      INSERT INTO sunday_meeting_item (id, sunday_meeting_id, type, section, order_index, task_id) VALUES
        ('legacy', 'meeting', 'calling_sustain', 'business', 0, 'default'),
        ('current', 'meeting', 'sustain', 'business', 1, 'custom'),
        ('welcome', 'meeting', 'member_welcome', 'business', 2, NULL);
    `);
    const tasks = db.prepare("SELECT * FROM task ORDER BY id").all();
    const states = db.prepare("SELECT * FROM task_type_state ORDER BY id").all();
    const assignments = db.prepare("SELECT * FROM task_type_state_assignment ORDER BY ward_id, state").all();
    const items = db.prepare("SELECT * FROM sunday_meeting_item ORDER BY id").all();
    db.exec(sql);
    assert.deepEqual(db.prepare("SELECT * FROM task ORDER BY id").all(), tasks.map((row) => renamed(row, "state", "in_front_of_ward", "sustain")));
    assert.deepEqual(db.prepare("SELECT * FROM task_type_state ORDER BY id").all(), states.map((row) => renamed(renamed(row, "state", "in_front_of_ward", "sustain"), "sunday_meeting_item_type", "calling_sustain", "sustain")));
    assert.deepEqual(db.prepare("SELECT * FROM task_type_state_assignment ORDER BY ward_id, state").all(), assignments.map((row) => row.ward_id === "assignment-collision" ? row : renamed(row, "state", "in_front_of_ward", "sustain")));
    assert.deepEqual(db.prepare("SELECT * FROM sunday_meeting_item ORDER BY id").all(), items.map((row) => renamed(row, "type", "calling_sustain", "sustain")));
    assert.deepEqual(db.pragma("foreign_key_check"), []);
    db.exec(sql);
    assert.deepEqual(db.prepare("SELECT * FROM task ORDER BY id").all(), tasks.map((row) => renamed(row, "state", "in_front_of_ward", "sustain")));
  } finally {
    db.close();
  }
});

test("sustain migration retains custom meanings, destination collisions, other task types and existing unrelated states", () => {
  const db = database();
  try {
    seed(db, "informative", [["in_front_of_ward", "member_welcome"]], ["in_front_of_ward"]);
    seed(db, "unmapped", [["in_front_of_ward", null]], ["in_front_of_ward"]);
    seed(db, "missing", [["custom", null]], ["in_front_of_ward"]);
    seed(db, "state-collision", [["in_front_of_ward", "calling_sustain"], ["sustain", "member_welcome"]], ["in_front_of_ward", "sustain"]);

    db.exec(`
      INSERT INTO task (id, ward_id, type, title, state) VALUES
        ('baptism', 'informative', 'child_baptism', 'Baptism', 'in_front_of_ward'),
        ('release', 'informative', 'calling_release', 'Release', 'in_front_of_ward'),
        ('quorum', 'informative', 'priesthood_aaronic', 'Quorum', 'sustain'),
        ('adult', 'informative', 'priesthood_aaronic_adult', 'Adult', 'sustain'),
        ('stake', 'informative', 'priesthood_melchizedek', 'Stake', 'sustain');
      INSERT INTO task_type_state (id, ward_id, task_type, state, label, sunday_meeting_item_type) VALUES
        ('other', 'informative', 'custom', 'in_front_of_ward', 'Custom sustaining', 'calling_sustain');
    `);
    const tasks = db.prepare("SELECT * FROM task ORDER BY id").all();
    const states = db.prepare("SELECT * FROM task_type_state ORDER BY id").all();
    const assignments = db.prepare("SELECT * FROM task_type_state_assignment ORDER BY ward_id, state").all();
    db.exec(sql);
    assert.deepEqual(db.prepare("SELECT * FROM task ORDER BY id").all(), tasks);
    assert.deepEqual(db.prepare("SELECT * FROM task_type_state ORDER BY id").all(), states.map((row) => renamed(row, "sunday_meeting_item_type", "calling_sustain", "sustain")));
    assert.deepEqual(db.prepare("SELECT * FROM task_type_state_assignment ORDER BY ward_id, state").all(), assignments);
    assert.deepEqual(db.pragma("foreign_key_check"), []);
  } finally {
    db.close();
  }
});

test("a custom task type can upgrade its calling_sustain lifecycle key, task and assignment together", () => {
  const db = database();
  try {
    seed(db, "ward", [["calling_sustain", "calling_sustain"]], ["calling_sustain"]);
    db.exec(`
      UPDATE task SET type = 'custom', state = 'calling_sustain';
      UPDATE task_type_state SET task_type = 'custom';
      UPDATE task_type_state_assignment SET task_type = 'custom';
    `);
    db.exec(sql);
    assert.deepEqual(db.prepare("SELECT type, state FROM task").get(), { type: "custom", state: "sustain" });
    assert.deepEqual(db.prepare("SELECT state, sunday_meeting_item_type FROM task_type_state").get(),
      { state: "sustain", sunday_meeting_item_type: "sustain" });
    assert.deepEqual(db.prepare("SELECT state, assign_to_user_id FROM task_type_state_assignment").get(),
      { state: "sustain", assign_to_user_id: "ward" });
  } finally {
    db.close();
  }
});
