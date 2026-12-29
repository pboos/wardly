import { migrateTestDatabase } from "../../lib/actions/migrate-test-db.mjs";
import { bindActionsForTest } from "@/lib/actions/test-support.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import { registerHooks } from "node:module";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import {
  LOCALE_COOKIE_MAX_AGE_SECONDS,
  LOCALE_COOKIE_NAME,
} from "../../lib/i18n/constants.ts";

globalThis.profileTest = { user: null, cookies: new Map(), sets: [] };
registerHooks({
  resolve(specifier, context, nextResolve) {
    const stubs = {
      "next/cache": "export function revalidatePath() {}",
      "next/headers": `export async function headers() { return new Headers(); }
      export async function cookies() {
        const t = globalThis.profileTest;
        return {
          get(name) { return t.cookies.has(name) ? { name, value: t.cookies.get(name) } : undefined; },
          set(name, value, options) { t.sets.push([name, value, options]); t.cookies.set(name, value); },
        };
      }`,
      "@/lib/auth/dal": `export async function getSessionUser() {
        const u = globalThis.profileTest.user;
        return u && { ...u };
      }`,
    };
    if (specifier in stubs)
      return {
        shortCircuit: true,
        url: `data:text/javascript,${encodeURIComponent(stubs[specifier])}`,
      };
    return nextResolve(specifier, context);
  },
});

const directory = mkdtempSync(join(tmpdir(), "wardly-profile-test-"));
process.env.DATABASE_URL = `file:${join(directory, "test.db")}`;
const db = new Database(join(directory, "test.db"));
migrateTestDatabase(db);
db.close();
const { prisma } = await import("../../lib/prisma.ts");
const actions = await import("./actions.ts");
const { adoptCookieLocale } = await import("../../lib/i18n/preferences.ts");
const { adoptLocaleCookieOnSignIn } = await import(
  "../../lib/i18n/sign-in-locale.ts"
);

const ward = await prisma.ward.create({ data: { id: "w1", name: "Ward" } });
const alice = await prisma.user.create({
  data: { id: "alice", ward_id: ward.id, name: "Alice", email: "a@x.test" },
});
const bob = await prisma.user.create({
  data: { id: "bob", ward_id: ward.id, name: "Bob", email: "b@x.test" },
});
const state = globalThis.profileTest;
const signIn = (user) => {
  state.user = { id: user.id, ward_id: user.ward_id };
};
const reset = async () => {
  state.user = null;
  state.cookies.clear();
  state.sets.length = 0;
  await prisma.user.updateMany({
    data: { locale: null, date_format: "auto" },
  });
  await prisma.user.update({ where: { id: "alice" }, data: { name: "Alice" } });
  await prisma.user.update({ where: { id: "bob" }, data: { name: "Bob" } });
};
const localeOf = async (id) =>
  (await prisma.user.findUniqueOrThrow({ where: { id } })).locale;
const withoutUpdatedAt = (user) => {
  const copy = { ...user };
  delete copy.updated_at;
  return copy;
};

test.after(async () => {
  await prisma.$disconnect();
  rmSync(directory, { recursive: true, force: true });
});

test("setLanguage saves the locale and cookie when signed in", async () => {
  await reset();
  signIn(alice);
  assert.deepEqual(await actions.setLanguage("de"), { ok: true });
  assert.equal(await localeOf("alice"), "de");
  assert.equal(await localeOf("bob"), null);
  const [name, value, options] = state.sets[0];
  assert.equal(name, LOCALE_COOKIE_NAME);
  assert.equal(value, "de");
  assert.equal(options.path, "/");
  assert.equal(options.maxAge, LOCALE_COOKIE_MAX_AGE_SECONDS);
  assert.equal(options.sameSite, "lax");
  assert.equal(options.httpOnly, false);
});

test("setLanguage only sets the cookie when signed out", async () => {
  await reset();
  assert.deepEqual(await actions.setLanguage("fr"), { ok: true });
  assert.equal(state.cookies.get(LOCALE_COOKIE_NAME), "fr");
  assert.equal(await localeOf("alice"), null);
  assert.equal(await localeOf("bob"), null);
});

test("setLanguage rejects unknown locales without writing", async () => {
  await reset();
  signIn(alice);
  for (const locale of ["xx", "../de", "", "DE", null]) {
    const result = await actions.setLanguage(locale);
    assert.equal(result.ok, false, String(locale));
    assert.ok(result.error);
  }
  assert.equal(state.sets.length, 0);
  assert.equal(await localeOf("alice"), null);
});

test("updateProfile validates input and updates only the session user", async () => {
  await reset();
  signIn(alice);
  const { updateProfile } = bindActionsForTest(actions, {
    userId: "alice",
    wardId: "w1",
  });
  const valid = {
    name: "  Alice Smith  ",
    locale: "it",
    dateFormat: "yyyy-MM-dd",
  };
  const before = withoutUpdatedAt(
    await prisma.user.findUniqueOrThrow({ where: { id: "alice" } }),
  );
  for (const input of [
    { ...valid, name: "   " },
    { ...valid, name: "x".repeat(101) },
    { ...valid, locale: "xx" },
    { ...valid, dateFormat: "yyyy/MM/dd" },
  ]) {
    const result = await updateProfile(input);
    assert.equal(result.ok, false, JSON.stringify(input));
    assert.ok(result.error);
  }
  assert.equal(state.sets.length, 0);
  assert.deepEqual(
    withoutUpdatedAt(
      await prisma.user.findUniqueOrThrow({ where: { id: "alice" } }),
    ),
    before,
  );

  const bobBefore = await prisma.user.findUniqueOrThrow({
    where: { id: "bob" },
  });
  assert.deepEqual(await updateProfile(valid), { ok: true });
  const saved = await prisma.user.findUniqueOrThrow({ where: { id: "alice" } });
  assert.equal(saved.name, "Alice Smith");
  assert.equal(saved.locale, "it");
  assert.equal(saved.date_format, "yyyy-MM-dd");
  assert.equal(state.cookies.get(LOCALE_COOKIE_NAME), "it");
  assert.deepEqual(
    await prisma.user.findUniqueOrThrow({ where: { id: "bob" } }),
    bobBefore,
  );
  assert.deepEqual(await updateProfile({ ...valid, name: "y".repeat(100) }), {
    ok: true,
  });

  state.user = null;
  await assert.rejects(updateProfile(valid), /session expired/i);
});

test("sign-in adopts a valid cookie locale only when the profile has none", async () => {
  await reset();
  await prisma.user.update({ where: { id: "bob" }, data: { locale: "fr" } });
  state.cookies.set(LOCALE_COOKIE_NAME, "it");
  await adoptLocaleCookieOnSignIn(alice.id);
  await adoptLocaleCookieOnSignIn(bob.id);
  assert.equal(await localeOf("alice"), "it");
  assert.equal(await localeOf("bob"), "fr");
});

test("sign-in locale adoption never fails sign-in when the write throws", async () => {
  await reset();
  state.cookies.set(LOCALE_COOKIE_NAME, "it");
  const original = prisma.user.updateMany;
  const originalError = console.error;
  const logged = [];
  prisma.user.updateMany = async () => {
    throw new Error("database is locked");
  };
  console.error = (...args) => logged.push(args);
  try {
    await adoptLocaleCookieOnSignIn(alice.id);
  } finally {
    prisma.user.updateMany = original;
    console.error = originalError;
  }
  assert.equal(logged.length, 1);
  assert.match(String(logged[0].at(-1)), /database is locked/);
  assert.equal(await localeOf("alice"), null);
});

test("updateProfile rejects non-object input", async () => {
  await reset();
  signIn(alice);
  const { updateProfile } = bindActionsForTest(actions, {
    userId: "alice",
    wardId: "w1",
  });
  for (const input of [null, undefined, "Alice", 42, ["Alice", "de", "auto"]]) {
    const result = await updateProfile(input);
    assert.equal(result.ok, false, String(input));
    assert.ok(result.error);
  }
  assert.equal(state.sets.length, 0);
});

test("adoptCookieLocale ignores missing or tampered cookies", async () => {
  await reset();
  for (const value of [undefined, "", "xx", "../de"]) {
    assert.equal(await adoptCookieLocale(prisma, "alice", value), false);
  }
  assert.equal(await localeOf("alice"), null);
  assert.equal(await adoptCookieLocale(prisma, "alice", "es"), true);
  assert.equal(await localeOf("alice"), "es");
});
