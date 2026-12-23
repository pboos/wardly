import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import Database from "better-sqlite3";

test("stored ward workflows still work in Tasks and Sunday meetings after migration", async t => {
  const directory = mkdtempSync(join(tmpdir(), "wardly-workflows-"));
  const file = join(directory, "test.db");
  process.env.DATABASE_URL = `file:${file}`;
  const { prisma } = await import("../prisma.ts");
  t.after(async () => {
    await prisma.$disconnect();
    rmSync(directory, { recursive: true, force: true });
  });
  const db = new Database(file);
  try {
    const migrations = new URL("../../prisma/migrations/", import.meta.url);
    for (const name of readdirSync(migrations).filter(n => /^\d/.test(n)).sort()) {
      if (name === "20261223120000_task_details") {
        db.exec(`
          INSERT INTO ward (id, name) VALUES ('w', 'Ward');
          INSERT INTO task_type (ward_id, type, name) VALUES ('w','member_welcome','Custom welcome');
          INSERT INTO task_type_state (id, ward_id, task_type, state, label, order_index, state_group, sunday_meeting_item_type)
          VALUES ('a','w','priesthood_aaronic_adult','ballot','Ward ballot',0,'active','sustain'),
                 ('b','w','priesthood_aaronic_adult','done','Done',1,'closed',NULL),
                 ('c','w','calling','todo','Prepare',0,'not_started',NULL),
                 ('d','w','calling','announce','Ward vote',1,'active','sustain'),
                 ('e','w','calling','done','Done',2,'closed',NULL),
                 ('f','w','member_welcome','present','Welcome',0,'active','member_welcome');
          INSERT INTO task_type_state_assignment (ward_id, task_type, state, assign_to_owner)
            VALUES ('w','calling','announce',1);
          INSERT INTO task (id, ward_id, type, state, title, description) VALUES
            ('ordination', 'w', 'priesthood_aaronic_adult', 'ballot', 'Priest', NULL),
            ('calling', 'w', 'calling', 'announce', 'Teacher', NULL),
            ('welcome', 'w', 'member_welcome', 'present', 'Jamie Test', 'Private notes');
          INSERT INTO sunday_meeting (id, ward_id, date, type) VALUES ('m','w','2027-01-10','sacrament');
          INSERT INTO sunday_meeting_item (id, sunday_meeting_id, type, section, order_index, task_id)
            VALUES ('i','m','member_welcome','business',0,'welcome');
        `);
      }
      db.exec(readFileSync(new URL(`${name}/migration.sql`, migrations), "utf8"));
    }
  } finally {
    db.close();
  }

  const { loadTaskTypes } = await import("./loader.ts");
  const { resolveTaskType } = await import("./details.ts");
  const { loadSundayMeetingTaskCandidates } = await import("../sunday-meetings/tasks.ts");
  const { loadSundayMeeting } = await import("../sunday-meetings/loaders.ts");
  const { buildLeadingScript } = await import("../sunday-meetings/leading-script.ts");
  const candidates = (await loadSundayMeetingTaskCandidates("w")).flatMap(group => group.items);

  await t.test("an adult ballot keeps its ward vote", () => {
    const vote = candidates.find(item => item.id === "ordination");
    assert.equal(vote?.itemType, "sustain");
    assert.equal(vote.stateLabel, "Ward ballot");
  });

  await t.test("a stored announce step keeps its vote and assignment separate from youth announcements", async () => {
    const vote = candidates.find(item => item.id === "calling");
    assert.equal(vote?.itemType, "sustain");
    assert.equal(vote.stateLabel, "Ward vote");
    const base = (await loadTaskTypes("w")).find(type => type.type === "calling");
    const legacy = resolveTaskType(base, null);
    assert.deepEqual(legacy.states.map(s => s.state), ["todo", "announce", "done"]);
    assert.equal(legacy.states[1].assign_to_owner, true);
    const youth = resolveTaskType(base, {
      kind: "calling", organisation: "aaronic_priesthood_quorums", quorum: "deacons", role: "secretary",
    });
    const presentations = youth.states.filter(state => state.sunday_meeting_item_type);
    assert.deepEqual(presentations.map(state => state.sunday_meeting_item_type), ["priesthood_aaronic_inform"]);
    assert.notEqual(presentations[0].state, "announce");
    assert.equal(presentations[0].assign_to_owner, false);
  });

  await t.test("a renamed custom welcome identifies the person without exposing private notes", async () => {
    const meeting = await loadSundayMeeting("w", "m");
    const script = buildLeadingScript({ meeting, contentLocale: "en", hymns: [] });
    const welcome = script.sections.flatMap(section => section.blocks).find(block => block.id === "i");
    const text = welcome.paragraphs.flatMap(paragraph => paragraph.spans).map(span => span.text).join("");
    assert.match(text, /We welcome Jamie Test/);
    assert.doesNotMatch(text, /Private notes/);
  });
});
