import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import Database from "better-sqlite3";

test("unifying ordinations preserves scheduling, assignments and unrelated custom welcomes", () => {
  const db = new Database(":memory:");
  const migrations = new URL("../../prisma/migrations/", import.meta.url);
  const migration = "20261223120000_task_details";
  const apply = name => db.exec(readFileSync(new URL(`${name}/migration.sql`, migrations), "utf8"));
  try {
    for (const name of readdirSync(migrations).filter(n => /^\d/.test(n) && n < migration).sort()) apply(name);
    db.exec(`
      INSERT INTO ward (id, name) VALUES ('w', 'Ward');
      INSERT INTO task (id, ward_id, type, state, title, due_date) VALUES
        ('a', 'w', 'priesthood_aaronic_adult', 'sustain', 'Priest', '2026-12-28'),
        ('b', 'w', 'priesthood_aaronic', 'in_front_of_ward', 'Old task', NULL),
        ('c', 'w', 'member_welcome', 'new', 'Welcome committee', NULL);
      INSERT INTO sunday_meeting (id, ward_id, date, type) VALUES ('m','w','2027-01-10','sacrament');
      INSERT INTO sunday_meeting_item (id, sunday_meeting_id, type, section, order_index, task_id)
        VALUES ('i','m','sustain','business',0,'a'), ('j','m','priesthood_aaronic_inform','business',1,'b');
      INSERT INTO task_type (ward_id, type, name) VALUES ('w','member_welcome','Custom welcome');
      INSERT INTO task_type_state (id, ward_id, task_type, state, label)
        VALUES ('s','w','member_welcome','new','Custom step');
      INSERT INTO task_type_state_assignment (ward_id, task_type, state, assign_to_owner)
        VALUES ('w','priesthood_aaronic_adult','todo',1), ('w','priesthood_aaronic_adult','sustain',1),
          ('w','priesthood_aaronic','sustain',0), ('w','member_welcome','new',1);
    `);
    const links = () => db.prepare("SELECT * FROM sunday_meeting_item ORDER BY id").all();
    const before = links();
    apply(migration);
    assert.deepEqual(links(), before);
    const [adult, youth, custom] = db.prepare("SELECT * FROM task ORDER BY id").all();
    assert.equal(adult.type, "priesthood_aaronic");
    assert.equal(adult.state, "sustain");
    assert.deepEqual(JSON.parse(adult.details), {
      kind: "priesthood_aaronic", office: "priest", ordinationYear: 2027, firstConferral: true,
    });
    assert.equal(youth.details, null);
    assert.equal(youth.state, "in_front_of_ward");
    assert.equal(youth.completed_at, null);
    assert.notEqual(custom.type, "member_welcome");
    assert.equal(db.prepare("SELECT type FROM task_type").get().type, custom.type);
    assert.equal(db.prepare("SELECT task_type FROM task_type_state").get().task_type, custom.type);
    const owner = db.prepare("SELECT assign_to_owner FROM task_type_state_assignment WHERE task_type = ? AND state = ?");
    assert.equal(owner.get(custom.type, "new").assign_to_owner, 1);
    assert.equal(owner.get(adult.type, "sustain").assign_to_owner, 0);
    assert.equal(owner.get(adult.type, "todo").assign_to_owner, 1);
  } finally {
    db.close();
  }
});
