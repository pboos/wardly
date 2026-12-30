import { migrateTestDatabase } from "../../lib/actions/migrate-test-db.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import { registerHooks } from "node:module";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { localAuthBypassEnabled } from "../../lib/auth/local-development.ts";
import {
  LOCAL_LOGIN_CODE,
  LOGIN_REQUEST_LIMIT,
  LOGIN_TTL_MS,
  MAX_LOGIN_ATTEMPTS,
  SESSION_COOKIE_NAME,
  CLAIM_AUTH_TIME,
  SESSION_MAX_LIFETIME_S,
} from "../../lib/auth/constants.ts";
import { renderLoginEmail } from "../../lib/auth/login-email.ts";

globalThis.loginTest = { emails: [], cookies: [], localeCookie: undefined };
registerHooks({
  resolve(specifier, context, nextResolve) {
    const stubs = {
      "server-only": "export {};",
      "next/navigation":
        "export function redirect(path) { throw new Error('redirect:' + path); }",
      "next/headers":
        "export async function headers() { return new Headers(); } export async function cookies() { return { get(name) { const value = name === 'wardly_session' ? globalThis.loginTest.session : name === 'wardly_locale' ? globalThis.loginTest.localeCookie : undefined; return value !== undefined ? { name, value } : undefined; }, set(...args) { globalThis.loginTest.cookies.push(args); } }; }",
      "next/server": "export function after(callback) { callback(); }",
      "@/lib/email":
        "export async function sendLoginEmail(opts) { globalThis.loginTest.emails.push(opts); }",
    };
    if (specifier in stubs)
      return {
        shortCircuit: true,
        url: `data:text/javascript,${encodeURIComponent(stubs[specifier])}`,
      };
    return nextResolve(specifier, context);
  },
});

test("local login uses real hashed codes and sessions, skips email, and enforces normal guards", async () => {
  const directory = mkdtempSync(join(tmpdir(), "wardly-login-test-"));
  process.env.DATABASE_URL = `file:${join(directory, "test.db")}`;
  process.env.JWT_SECRET = "test-only-secret-with-at-least-32-characters";
  const db = new Database(join(directory, "test.db"));
  migrateTestDatabase(db);
  db.close();
  const { prisma } = await import("../../lib/prisma.ts");
  const { requestLogin, verifyCode } = await import("./actions.ts");
  const { verifyJwt, signJwt } = await import("../../lib/auth/session.ts");
  const { getSessionUser } = await import("../../lib/auth/dal.ts");
  const form = (email, code) => {
    const data = new FormData();
    data.set("email", email);
    data.set("redirect", "/members");
    if (code) data.set("code", code);
    return data;
  };
  const idle = { status: "idle" };
  try {
    process.env.LOCAL_AUTH_BYPASS = "true";
    for (const env of ["production", "test", ""]) {
      process.env.NODE_ENV = env;
      assert.throws(localAuthBypassEnabled, /only allowed in development/);
      await assert.rejects(
        requestLogin(idle, form("demo@example.test")),
        /only allowed in development/,
      );
      await assert.rejects(
        verifyCode(idle, form("demo@example.test", LOCAL_LOGIN_CODE)),
        /only allowed in development/,
      );
    }
    process.env.NODE_ENV = "development";
    const ward = await prisma.ward.create({ data: { name: "Test" } });
    const user = await prisma.user.create({
      data: { ward_id: ward.id, name: "Demo", email: "demo@example.test" },
    });
    const request = () => requestLogin(idle, form(user.email));
    const verify = (code = LOCAL_LOGIN_CODE) =>
      verifyCode(idle, form(user.email, code));
    assert.equal((await verify()).status, "error"); // A request is still required.
    assert.equal((await request()).status, "email_sent");
    const login = await prisma.login.findUniqueOrThrow({
      where: { user_id: user.id },
    });
    assert.notEqual(login.code_hash, LOCAL_LOGIN_CODE);
    assert.equal(globalThis.loginTest.emails.length, 0);
    globalThis.loginTest.localeCookie = "it";
    await assert.rejects(verify(), /redirect:\/members/);
    assert.equal(
      (await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).locale,
      "it",
    );
    assert.equal(await prisma.login.count(), 0);
    const [name, token, options] = globalThis.loginTest.cookies[0];
    assert.equal(name, SESSION_COOKIE_NAME);
    assert.equal(options.httpOnly, true);
    assert.equal((await verifyJwt(token)).sub, user.id);
    globalThis.loginTest.session = token;
    assert.equal((await getSessionUser())?.id, user.id);
    const { exp, iat, ...claims } = await verifyJwt(token);
    assert.ok(exp && iat);
    const tooOld = Math.floor(Date.now() / 1000) - SESSION_MAX_LIFETIME_S - 1;
    assert.equal(await verifyJwt(await signJwt({ ...claims, [CLAIM_AUTH_TIME]: tooOld })), null);
    await prisma.user.update({
      where: { id: user.id },
      data: { session_version: { increment: 1 } },
    });
    assert.equal(await getSessionUser(), null); // Logout revokes earlier tokens.
    assert.equal((await verify()).status, "error"); // Single-use.
    await request();
    for (let attempt = 0; attempt < MAX_LOGIN_ATTEMPTS; attempt++)
      assert.equal((await verify("WRONG!")).status, "error");
    assert.equal(await prisma.login.count(), 0);
    await request();
    // Parallel guesses must not exceed the attempt cap and keep the code alive.
    await Promise.all(
      Array.from({ length: MAX_LOGIN_ATTEMPTS + 2 }, () => verify("WRONG!")),
    );
    assert.equal(await prisma.login.count(), 0);
    assert.equal((await verify()).status, "error");
    await request();
    await prisma.login.update({
      where: { user_id: user.id },
      data: { created_at: new Date(Date.now() - LOGIN_TTL_MS - 1000) },
    });
    assert.equal((await verify()).status, "error");
    await requestLogin(idle, form("missing@example.test"));
    assert.equal(
      (await verifyCode(idle, form("missing@example.test", LOCAL_LOGIN_CODE)))
        .status,
      "error",
    );
    for (let i = 0; i < LOGIN_REQUEST_LIMIT; i++)
      assert.equal(
        (await requestLogin(idle, form("limited@example.test"))).status,
        "email_sent",
      );
    assert.match(
      (await requestLogin(idle, form("limited@example.test"))).message,
      /Troppe richieste di accesso/, // Locale cookie is still "it".
    );
    for (const invalid of ['a"b@example.test', "a;b@example.test", "a@b.test>"])
      assert.match(
        (await requestLogin(idle, form(invalid))).message,
        /indirizzo email valido/,
      );
    await request();
    process.env.LOCAL_AUTH_BYPASS = "false";
    process.env.NODE_ENV = "production";
    assert.equal((await verify()).status, "error"); // Old local codes cannot survive switching modes.
    await request();
    assert.equal(globalThis.loginTest.emails.length, 1);
    assert.notEqual(globalThis.loginTest.emails[0].code, LOCAL_LOGIN_CODE);
    await assert.rejects(
      verify(globalThis.loginTest.emails[0].code),
      /redirect:\/members/,
    );

    // Login emails use the profile language, then the request language, then the ward's.
    const germanWard = await prisma.ward.create({ data: { name: "Bern", content_locale: "de" } });
    const newcomer = await prisma.user.create({
      data: { ward_id: germanWard.id, name: "Neu", email: "new@example.test" },
    });
    const lastEmail = () => globalThis.loginTest.emails.at(-1);
    globalThis.loginTest.localeCookie = "fr";
    assert.deepEqual(await requestLogin(idle, form(newcomer.email)), {
      status: "email_sent",
      email: newcomer.email,
    });
    assert.equal(lastEmail().to, newcomer.email);
    assert.equal(lastEmail().locale, "fr");
    const sent = globalThis.loginTest.emails.length;
    assert.deepEqual(await requestLogin(idle, form("unknown@example.test")), {
      status: "email_sent",
      email: "unknown@example.test",
    });
    assert.equal(globalThis.loginTest.emails.length, sent); // Still no email for unknown addresses.
    await request(); // Profile language "it" (adopted above) wins over the cookie.
    assert.equal(lastEmail().locale, "it");
    globalThis.loginTest.localeCookie = undefined;
    await requestLogin(idle, form(newcomer.email));
    assert.equal(lastEmail().locale, "de");

    const french = await renderLoginEmail({
      name: "<Zoé>",
      code: "AB12CD",
      link: "https://ward.test/login/verify?token=abc",
      locale: "fr",
    });
    assert.equal(french.subject, "Votre code de connexion Wardly");
    assert.match(french.text, /^Bonjour <Zoé>,/);
    assert.match(french.text, /AB12CD/);
    assert.match(french.text, /5 minutes/);
    assert.match(french.html, /<html lang="fr">/);
    assert.match(french.html, /Bonjour &lt;Zoé&gt;,/);
    assert.doesNotMatch(french.html, /<Zoé>/);
    assert.doesNotMatch(french.text, /Use this code|expire in/);
  } finally {
    await prisma.$disconnect();
    rmSync(directory, { recursive: true, force: true });
  }
});
