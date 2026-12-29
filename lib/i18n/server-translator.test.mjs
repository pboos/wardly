import assert from "node:assert/strict";
import test from "node:test";
import { registerHooks } from "node:module";

globalThis.translatorTest = { cookie: undefined, acceptLanguage: null, user: null, outside: false };
registerHooks({
  resolve(specifier, context, nextResolve) {
    const stubs = {
      "next/headers": `
        const t = globalThis.translatorTest;
        const guard = () => { if (t.outside) throw new Error("outside a request scope"); };
        export async function cookies() {
          guard();
          return { get: (name) => name === "wardly_locale" && t.cookie !== undefined ? { name, value: t.cookie } : undefined };
        }
        export async function headers() {
          guard();
          return { get: (name) => (name === "accept-language" ? t.acceptLanguage : null) };
        }`,
      "@/lib/auth/dal": `export async function getSessionUser() { return globalThis.translatorTest.user; }`,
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
  Object.assign(globalThis.translatorTest, { cookie: undefined, acceptLanguage: null, user: null, outside: false }, next);
}

test("falls back to English outside a request scope", async () => {
  setRequest({ outside: true });
  const t = await getServerTranslator("profile");
  assert.equal(t("title"), "Profile");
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
