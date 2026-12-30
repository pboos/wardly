import assert from "node:assert/strict";
import test from "node:test";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";

test("Sunday digest delivery persistence and concurrency", async (t) => {
  const directory = mkdtempSync(join(tmpdir(), "wardly-reminder-test-"));
  process.env.DATABASE_URL = `file:${join(directory, "test.db")}`;
  const db = new Database(join(directory, "test.db"));
  const migrations = new URL("../../prisma/migrations/", import.meta.url);
  for (const name of readdirSync(migrations).filter((name) => /^\d/.test(name)).sort()) {
    db.exec(readFileSync(new URL(`${name}/migration.sql`, migrations), "utf8"));
  }
  db.close();
  const { prisma } = await import("../prisma.ts");
  const { sendDueTaskDigests } = await import("./reminder-service.ts");
  const { claimDelivery, finishDelivery } =
    await import("./reminder-delivery.ts");
  let now = new Date("2026-09-20T06:00:00Z");
  const options = (send) => ({
    send,
    baseUrl: "https://ward.test",
    now: () => now,
  });
  async function seed() {
    await prisma.ward.deleteMany();
    now = new Date("2026-09-20T06:00:00Z");
    const ward = await prisma.ward.create({
      data: {
        name: "Zurich",
        time_zone: "Europe/Zurich",
        sacrament_start_time: "09:00",
      },
    });
    const user = await prisma.user.create({
      data: { ward_id: ward.id, name: "First", email: "first@example.com" },
    });
    await prisma.task.create({
      data: {
        ward_id: ward.id,
        assigned_user_id: user.id,
        type: "todo",
        title: "Future task",
        due_date: "2027-01-01",
      },
    });
    return { ward, user };
  }
  try {
    await t.test(
      "all unfinished assignments, no empty emails, weekly deduplication and ward isolation",
      async () => {
        const { ward, user } = await seed();
        const other = await prisma.ward.create({
          data: {
            name: "Denver",
            time_zone: "America/Denver",
            sacrament_start_time: "09:00",
          },
        });
        const otherUser = await prisma.user.create({
          data: {
            ward_id: other.id,
            name: "Other",
            email: "other@example.com",
          },
        });
        await prisma.user.create({
          data: { ward_id: ward.id, name: "Empty", email: "empty@example.com" },
        });
        await prisma.task.createMany({
          data: [
            {
              ward_id: ward.id,
              assigned_user_id: user.id,
              type: "todo",
              title: "Completed",
              completed_at: "2026-09-19",
            },
            { ward_id: ward.id, type: "todo", title: "Unassigned" },
            {
              ward_id: other.id,
              assigned_user_id: otherUser.id,
              type: "todo",
              title: "Other ward",
            },
          ],
        });
        // Conference Sundays still send.
        await prisma.sunday_meeting.create({
          data: {
            ward_id: ward.id,
            date: "2026-09-20",
            type: "general_conference",
          },
        });
        const mails = [];
        assert.deepEqual(
          await sendDueTaskDigests(
            options(async (m) => {
              mails.push(m);
            }),
          ),
          { sent: 1, failed: 0 },
        );
        assert.equal(mails[0].tasks.length, 1);
        assert.equal(mails[0].tasks[0].title, "Future task");
        assert.equal(mails[0].tasks[0].typeKey, "todo");
        assert.equal(mails[0].tasks[0].type, "Task");
        assert.equal(mails[0].tasks[0].state, "To do");
        assert.equal(mails[0].tasks[0].progress, 0);
        assert.match(mails[0].tasks[0].stateColor, /^#[0-9a-f]{6}$/i);
        assert.equal(mails[0].to, user.email);
        assert.equal(mails[0].tasksUrl, "https://ward.test/tasks");
        assert.equal(mails[0].locale, "en");
        await sendDueTaskDigests(
          options(async (m) => {
            mails.push(m);
          }),
        );
        assert.equal(mails.length, 1);
        now = new Date("2026-09-27T06:00:00Z");
        await sendDueTaskDigests(
          options(async (m) => {
            mails.push(m);
          }),
        );
        assert.equal(mails.length, 2);
      },
    );

    await t.test("uses the actual task workflow for reminder state labels and progress", async () => {
      const { ward, user } = await seed();
      await prisma.task.createMany({ data: [
        {
          ward_id: ward.id,
          assigned_user_id: user.id,
          type: "calling",
          title: "Deacons quorum president",
          state: "sustain",
          details: JSON.stringify({
            kind: "calling", organisation: "aaronic_priesthood_quorums", role: "president", quorum: "deacons",
          }),
        },
        {
          ward_id: ward.id,
          assigned_user_id: user.id,
          type: "member_welcome",
          title: "Incoming member",
          state: "todo",
          details: JSON.stringify({ kind: "member_welcome", reason: "moved_in" }),
        },
      ] });
      const mails = [];
      await sendDueTaskDigests(options(async (mail) => { mails.push(mail); }));
      const calling = mails[0].tasks.find((task) => task.typeKey === "calling");
      assert.equal(calling.state, "Sustain in deacons quorum");
      assert.equal(calling.progress, 1 / 3);
      const welcome = mails[0].tasks.find((task) => task.typeKey === "member_welcome");
      assert.equal(welcome.state, "Obtain membership record");
    });

    await t.test("digests carry the recipient's language and date format with translated built-in labels", async () => {
      const { ward, user } = await seed();
      await prisma.ward.update({ where: { id: ward.id }, data: { content_locale: "de" } });
      const french = await prisma.user.create({
        data: { ward_id: ward.id, name: "Zoé", email: "zoe@example.com", locale: "fr", date_format: "dd/MM/yyyy" },
      });
      await prisma.task.create({ data: { ward_id: ward.id, assigned_user_id: french.id, type: "todo", title: "Préparer" } });
      const mails = [];
      await sendDueTaskDigests(options(async (mail) => { mails.push(mail); }));
      const german = mails.find((mail) => mail.to === user.email);
      assert.equal(german.locale, "de");
      assert.equal(german.dateFormat, "auto");
      assert.equal(german.tasks[0].type, "Aufgabe");
      assert.equal(german.tasks[0].state, "Offen");
      const frenchMail = mails.find((mail) => mail.to === french.email);
      assert.equal(frenchMail.locale, "fr");
      assert.equal(frenchMail.dateFormat, "dd/MM/yyyy");
    });

    await t.test("owned and assigned union uses IDs, excludes unrelated or closed tasks, and retries fresh ownership", async () => {
      const { ward, user } = await seed();
      const owner = await prisma.user.create({ data: { ward_id: ward.id, name: user.name, email: "owner@example.com" } });
      await prisma.user.create({ data: { ward_id: ward.id, name: "Third party", email: "third@example.com" } });
      await prisma.task.updateMany({ data: { owner_user_id: user.id } });
      const delegated = await prisma.task.create({ data: { ward_id: ward.id, type: "todo", title: "Delegated", owner_user_id: owner.id, assigned_user_id: user.id } });
      await prisma.task.createMany({ data: [
        { ward_id: ward.id, type: "todo", title: "Owned unassigned", owner_user_id: owner.id },
        { ward_id: ward.id, type: "todo", title: "Closed owned", owner_user_id: owner.id, completed_at: "2026-09-19" },
        { ward_id: ward.id, type: "todo", title: "Unrelated" },
      ] });
      const mails = [];
      await sendDueTaskDigests(options(async (mail) => {
        mails.push(mail);
        if (mail.to === owner.email) throw new Error("Retry owner");
      }));
      assert.equal(mails.length, 2);
      const assignedMail = mails.find((mail) => mail.to === user.email);
      assert.equal(assignedMail.tasks.filter((task) => task.title === "Future task").length, 1);
      assert.deepEqual(assignedMail.tasks.find((task) => task.title === "Future task").assignment, { kind: "self", name: user.name });
      const ownedMail = mails.find((mail) => mail.to === owner.email);
      assert.deepEqual(ownedMail.tasks.map((task) => task.title).sort(), ["Delegated", "Owned unassigned"]);
      assert.deepEqual(ownedMail.tasks.find((task) => task.title === "Delegated").assignment, { kind: "other", name: user.name });
      assert.deepEqual(ownedMail.tasks.find((task) => task.title === "Owned unassigned").assignment, { kind: "unassigned" });
      await prisma.task.update({ where: { id: delegated.id }, data: { title: "Fresh delegated", assigned_user_id: null } });
      now = new Date("2026-09-20T06:01:00Z");
      const retried = [];
      assert.deepEqual(await sendDueTaskDigests(options(async (mail) => retried.push(mail))), { sent: 1, failed: 0 });
      assert.equal(retried[0].to, owner.email);
      assert.deepEqual(retried[0].tasks.find((task) => task.title === "Fresh delegated").assignment, { kind: "unassigned" });
    });

    await t.test(
      "resolved ward metadata and unknown states reach the renderer",
      async () => {
        const { ward, user } = await seed();
        await prisma.task_type.create({
          data: {
            ward_id: ward.id,
            type: "temple_recommend",
            name: "Ward temple workflow",
            color: "#123456",
            enabled: false,
          },
        });
        await prisma.task_type_state.createMany({
          data: [
            {
              ward_id: ward.id,
              task_type: "temple_recommend",
              state: "start",
              label: "Begin",
              state_group: "not_started",
              order_index: 0,
            },
            {
              ward_id: ward.id,
              task_type: "temple_recommend",
              state: "review",
              label: "Ward review",
              color: "#654321",
              state_group: "active",
              order_index: 1,
            },
            {
              ward_id: ward.id,
              task_type: "temple_recommend",
              state: "finish",
              label: "Finish",
              state_group: "closed",
              order_index: 2,
            },
          ],
        });
        await prisma.task.createMany({
          data: [
            {
              ward_id: ward.id,
              assigned_user_id: user.id,
              type: "temple_recommend",
              state: "review",
              title: "Overridden",
            },
            {
              ward_id: ward.id,
              assigned_user_id: user.id,
              type: "temple_recommend",
              state: "missing",
              title: "Unknown state",
            },
            {
              ward_id: ward.id,
              assigned_user_id: user.id,
              type: "unknown",
              state: "missing",
              title: "Unknown type",
            },
          ],
        });
        await sendDueTaskDigests(
          options(async (digest) => {
            const overridden = digest.tasks.find(
              (task) => task.title === "Overridden",
            );
            assert.equal(overridden.typeKey, "temple_recommend");
            assert.equal(overridden.type, "Ward temple workflow");
            assert.equal(overridden.typeColor, "#123456");
            assert.equal(overridden.state, "Ward review");
            assert.equal(overridden.stateColor, "#654321");
            assert.equal(overridden.progress, 0.5);
            for (const title of ["Unknown state", "Unknown type"]) {
              const unknown = digest.tasks.find((task) => task.title === title);
              assert.equal(unknown.state, "missing");
              assert.equal(unknown.progress, 0);
              assert.equal(unknown.stateColor, "#71717a");
            }
          }),
        );
      },
    );

    await t.test("overlapping workers claim only once", async () => {
      await seed();
      let release;
      let entered;
      const sending = new Promise((resolve) => {
        entered = resolve;
      });
      const gate = new Promise((resolve) => {
        release = resolve;
      });
      let count = 0;
      const first = sendDueTaskDigests(
        options(async () => {
          count++;
          entered();
          await gate;
        }),
      );
      await sending;
      try {
        await sendDueTaskDigests(
          options(async () => {
            count++;
          }),
        );
        assert.equal(count, 1);
      } finally {
        release();
        await first;
      }
    });

    await t.test(
      "simultaneous first claims have exactly one owner",
      async () => {
        const { ward, user } = await seed();
        const claims = await Promise.all(
          Array.from({ length: 4 }, () =>
            claimDelivery(ward.id, user.id, "2026-09-20", now),
          ),
        );
        assert.equal(claims.filter(Boolean).length, 1);
        assert.equal(await prisma.task_digest_delivery.count(), 1);
      },
    );

    await t.test(
      "failed emails back off and retry with current assignments, never after start",
      async () => {
        await seed();
        const failed = await sendDueTaskDigests(
          options(async () => {
            throw new Error("SMTP failure");
          }),
        );
        assert.equal(failed.failed, 1);
        let count = 0;
        await sendDueTaskDigests(
          options(async () => {
            count++;
          }),
        );
        assert.equal(count, 0);
        await prisma.task.updateMany({
          data: { title: "Updated before retry" },
        });
        now = new Date("2026-09-20T06:01:00Z");
        await sendDueTaskDigests(
          options(async (digest) => {
            assert.equal(digest.tasks[0].title, "Updated before retry");
            count++;
          }),
        );
        assert.equal(count, 1);
        await seed();
        await sendDueTaskDigests(
          options(async () => {
            throw new Error("SMTP failure");
          }),
        );
        now = new Date("2026-09-20T07:00:00Z");
        await sendDueTaskDigests(
          options(async () => {
            count++;
          }),
        );
        assert.equal(count, 1);
      },
    );

    await t.test(
      "expired leases recover and old owners cannot finalize",
      async () => {
        const { ward, user } = await seed();
        const first = await claimDelivery(ward.id, user.id, "2026-09-20", now);
        assert.ok(first);
        assert.equal(
          await claimDelivery(ward.id, user.id, "2026-09-20", now),
          null,
        );
        now = new Date(now.getTime() + 5 * 60000);
        const second = await claimDelivery(ward.id, user.id, "2026-09-20", now);
        assert.ok(second);
        await finishDelivery(first.id, first.claim_token, now);
        assert.equal(
          (
            await prisma.task_digest_delivery.findUniqueOrThrow({
              where: { id: first.id },
            })
          ).status,
          "sending",
        );
        await finishDelivery(second.id, second.claim_token, now);
        assert.equal(
          await claimDelivery(ward.id, user.id, "2026-09-20", now),
          null,
        );
      },
    );
  } finally {
    await prisma.$disconnect();
    rmSync(directory, { recursive: true, force: true });
  }
});
