import assert from "node:assert/strict";
import { test } from "node:test";
import { matchAcceptLanguage, resolveLocale } from "./resolve-locale.ts";
import { isDateFormat } from "./locales.ts";

const noHeader = { acceptLanguage: null };

test("profile locale beats cookie", () => {
  assert.equal(
    resolveLocale({ userLocale: "fr", cookieLocale: "de", ...noHeader }),
    "fr",
  );
});

test("cookie beats Accept-Language and profile beats both", () => {
  assert.equal(
    resolveLocale({ userLocale: null, cookieLocale: "de", acceptLanguage: "fr" }),
    "de",
  );
  assert.equal(
    resolveLocale({ userLocale: "it", cookieLocale: "de", acceptLanguage: "fr" }),
    "it",
  );
});

test("null profile locale uses the cookie", () => {
  assert.equal(
    resolveLocale({ userLocale: null, cookieLocale: "de", ...noHeader }),
    "de",
  );
});

test("invalid cookies fall through to Accept-Language", () => {
  for (const cookieLocale of ["xx", "../de", ""]) {
    assert.equal(
      resolveLocale({ userLocale: null, cookieLocale, acceptLanguage: "it" }),
      "it",
      cookieLocale,
    );
  }
});

test("stored invalid profile locale is ignored", () => {
  assert.equal(
    resolveLocale({ userLocale: "klingon", cookieLocale: "es", ...noHeader }),
    "es",
  );
});

test("Accept-Language matches the primary subtag", () => {
  assert.equal(matchAcceptLanguage("pt-BR,pt;q=0.9,en;q=0.8"), "pt");
});

test("Accept-Language respects q-values", () => {
  assert.equal(matchAcceptLanguage("en;q=0.1, it;q=0.9"), "it");
});

test("unsupported or malformed Accept-Language resolves to en", () => {
  for (const acceptLanguage of ["zh-CN", "%%%", null]) {
    assert.equal(
      resolveLocale({ userLocale: undefined, cookieLocale: undefined, acceptLanguage }),
      "en",
      String(acceptLanguage),
    );
  }
  assert.equal(matchAcceptLanguage("zh-CN"), undefined);
  assert.equal(matchAcceptLanguage("%%%"), undefined);
});

test("isDateFormat accepts only the supported formats", () => {
  assert.equal(isDateFormat("dd.MM.yyyy"), true);
  assert.equal(isDateFormat("auto"), true);
  assert.equal(isDateFormat("yyyy/MM/dd"), false);
  assert.equal(isDateFormat(null), false);
});
