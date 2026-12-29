import "server-only";
import { createTranslator, type NamespaceKeys, type NestedKeyOf } from "next-intl";
import * as nextHeaders from "next/headers";
import { getSessionUser } from "@/lib/auth/dal";
import { LOCALE_COOKIE_NAME } from "./constants";
import { DEFAULT_UI_LOCALE, type UiLocale } from "./locales";
import { englishFallback, loadMessages, type Messages } from "./messages";
import { resolveLocale } from "./resolve-locale";

/** UI locale of the current request; `"en"` outside a request scope. */
export async function getServerLocale(): Promise<UiLocale> {
  try {
    const user = await getSessionUser();
    const cookieLocale = (await nextHeaders.cookies()).get(LOCALE_COOKIE_NAME)?.value;
    let acceptLanguage: string | null = null;
    try {
      acceptLanguage = (await nextHeaders.headers()).get("accept-language");
    } catch {
      // The header is optional; the profile and cookie still decide.
    }
    return resolveLocale({ userLocale: user?.locale, cookieLocale, acceptLanguage });
  } catch {
    return DEFAULT_UI_LOCALE;
  }
}

/** Translator for server actions and route handlers; falls back to English outside a request (e.g. node:test). */
export async function getServerTranslator<
  Namespace extends NamespaceKeys<Messages, NestedKeyOf<Messages>> = never,
>(namespace?: Namespace) {
  const locale = await getServerLocale();
  return createTranslator<Messages, Namespace>({
    locale,
    messages: await loadMessages(locale),
    namespace,
    getMessageFallback: ({ key, namespace }) => englishFallback(key, namespace),
  });
}
