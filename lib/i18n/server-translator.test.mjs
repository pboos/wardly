import assert from "node:assert/strict";
import test from "node:test";
import { registerHooks } from "node:module";

globalThis.translatorTest = { cookie: undefined, acceptLanguage: null, user: null, userError: null, cookieError: null, outside: false };
registerHooks({
  resolve(specifier, context, nextResolve) {
    const stubs = {
      "next/headers": `
        const t = globalThis.translatorTest;
        const guard = () => {
          if (t.outside) throw t.outside === true ? new Error("\`cookies\` was called outside a request scope.") : t.outside;
          if (t.cookieError) throw t.cookieError;
        };
        export async function cookies() {
          guard();
          return { get: (name) => name === "wardly_locale" && t.cookie !== undefined ? { name, value: t.cookie } : undefined };
        }
        export async function headers() {
          guard();
          return { get: (name) => (name === "accept-language" ? t.acceptLanguage : null) };
        }`,
      "@/lib/auth/dal": `export async function getSessionUser() {
        const t = globalThis.translatorTest;
        if (t.userError) throw t.userError;
        return t.user;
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

const { getServerTranslator } = await import("./server-translator.ts");

function setRequest(next) {
  Object.assign(
    globalThis.translatorTest,
    { cookie: undefined, acceptLanguage: null, user: null, userError: null, cookieError: null, outside: false },
    next,
  );
}

test("falls back to English outside a request scope", async () => {
  setRequest({ outside: true, user: { locale: "de" } });
  const t = await getServerTranslator("profile");
  assert.equal(t("title"), "Profile");
});

test("detects a missing request by Next.js error code, not only by wording", async () => {
  const reworded = Object.assign(new Error("headers() needs an incoming request."), { __NEXT_ERROR_CODE: "E251" });
  setRequest({ outside: reworded, user: { locale: "de" } });
  assert.equal((await getServerTranslator("profile"))("title"), "Profile");
});

test("an explicit locale skips request detection", async () => {
  setRequest({ outside: true });
  assert.equal((await getServerTranslator("profile", "de"))("title"), "Profil");
});

test("a failing user lookup is logged and the cookie still decides", async (context) => {
  const logged = [];
  context.mock.method(console, "error", (...args) => logged.push(args));
  setRequest({ userError: new Error("database unavailable"), cookie: "de", acceptLanguage: "fr" });
  assert.equal((await getServerTranslator("profile"))("title"), "Profil");
  assert.equal(logged.length, 1);
  assert.equal(logged[0][1].message, "database unavailable");
});

test("other request errors and Next.js internals are not swallowed", async () => {
  const redirect = Object.assign(new Error("NEXT_REDIRECT"), { digest: "NEXT_REDIRECT;replace;/login;307;" });
  setRequest({ userError: redirect, cookie: "de" });
  await assert.rejects(getServerTranslator("profile"), (error) => error === redirect);
  setRequest({ cookieError: new Error("cookie store broken") });
  await assert.rejects(getServerTranslator("profile"), /cookie store broken/);
});

test("resolves the profile locale before the cookie and Accept-Language", async () => {
  setRequest({ user: { locale: "de" }, cookie: "fr", acceptLanguage: "es" });
  assert.equal((await getServerTranslator("profile"))("title"), "Profil");
  setRequest({ cookie: "fr", acceptLanguage: "es" });
  assert.equal((await getServerTranslator("profile"))("save"), "Enregistrer le profil");
  setRequest({ cookie: "../de", acceptLanguage: "pt-BR,pt;q=0.9" });
  assert.equal((await getServerTranslator("profile"))("save"), "Salvar perfil");
});

test("works without a namespace", async () => {
  setRequest({ cookie: "it" });
  assert.equal((await getServerTranslator())("profile.save"), "Salva profilo");
});
