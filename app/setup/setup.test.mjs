import { migrateTestDatabase } from "../../lib/actions/migrate-test-db.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import { registerHooks } from "node:module";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";

// Only the framework navigation boundary is stubbed; use the real action and DB.
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/navigation") {
      return {
        shortCircuit: true,
        url: "data:text/javascript,export function redirect(path) { throw new Error('redirect:' + path); }",
      };
    }
    return nextResolve(specifier, context);
  },
});

test("setup persists supported ward languages and rejects invalid input", async () => {
  const directory = mkdtempSync(join(tmpdir(), "wardly-setup-test-"));
  process.env.DATABASE_URL = `file:${join(directory, "test.db")}`;
  const db = new Database(join(directory, "test.db"));
  migrateTestDatabase(db);
  db.close();
  const { prisma } = await import("../../lib/prisma.ts");
  const { setupInitialWard } = await import("./actions.ts");
  const form = (locale) => {
    const data = new FormData();
    data.set("wardName", "Test ward");
    data.set("timeZone", "Europe/Zurich");
    data.set("sacramentStartTime", "09:30");
    data.set("userName", "Test user");
    data.set("userEmail", "test@example.com");
    if (locale !== undefined) data.set("contentLocale", locale);
    return data;
  };
  try {
    for (const locale of [undefined, "fr", "de-CH", ""]) {
      await assert.rejects(
        setupInitialWard(form(locale)),
        /supported ward language/,
      );
      assert.equal(await prisma.ward.count(), 0);
      assert.equal(await prisma.user.count(), 0);
    }
    for (const [field, value] of [
      ["timeZone", ""],
      ["timeZone", "Mars/Base"],
      ["timeZone", "+02:00"],
      ["sacramentStartTime", ""],
      ["sacramentStartTime", "24:00"],
      ["sacramentStartTime", "9:30"],
    ]) {
      const invalid = form("en");
      invalid.set(field, value);
      await assert.rejects(setupInitialWard(invalid), /valid/);
      assert.equal(await prisma.ward.count(), 0);
    }
    for (const email of ['a"b@example.com', "a;b@example.com", "a@b.com>"]) {
      const invalid = form("en");
      invalid.set("userEmail", email);
      await assert.rejects(setupInitialWard(invalid), /valid email/);
    }
    const nodeEnv = process.env.NODE_ENV;
    try {
      process.env.NODE_ENV = "production";
      await assert.rejects(setupInitialWard(form("en")), /setup token/);
      process.env.SETUP_TOKEN = "short";
      await assert.rejects(setupInitialWard(form("en")), /setup token/);
      process.env.SETUP_TOKEN = "correct-horse-battery-staple";
      const wrong = form("en");
      wrong.set("setupToken", "incorrect-horse-battery");
      await assert.rejects(setupInitialWard(wrong), /setup token/);
      assert.equal(await prisma.ward.count(), 0);
      const right = form("en");
      right.set("setupToken", "correct-horse-battery-staple");
      await assert.rejects(setupInitialWard(right), /redirect:\/login/);
      await prisma.ward.deleteMany();
    } finally {
      process.env.NODE_ENV = nodeEnv;
      delete process.env.SETUP_TOKEN;
    }
    for (const locale of ["en", "de"]) {
      await assert.rejects(setupInitialWard(form(locale)), /redirect:\/login/);
      const ward = await prisma.ward.findFirstOrThrow();
      assert.equal(ward.content_locale, locale);
      assert.equal(ward.time_zone, "Europe/Zurich");
      assert.equal(ward.sacrament_start_time, "09:30");
      assert.equal(await prisma.user.count(), 1);
      await assert.rejects(
        setupInitialWard(form(locale)),
        /already been completed/,
      );
      await prisma.ward.deleteMany();
    }
  } finally {
    await prisma.$disconnect();
    rmSync(directory, { recursive: true, force: true });
  }
});
