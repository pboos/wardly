import "server-only";
import { createTranslator, type NamespaceKeys, type NestedKeyOf } from "next-intl";
import * as nextHeaders from "next/headers";
import * as nextNavigation from "next/navigation";
import { getSessionUser } from "@/lib/auth/dal";
import { LOCALE_COOKIE_NAME } from "./constants";
import { DEFAULT_UI_LOCALE, type UiLocale } from "./locales";
import { englishFallback, loadMessages, type Messages } from "./messages";
import { resolveLocale } from "./resolve-locale";

// Namespace imports: test stubs of these modules may export only part of the API.
function rethrowNextInternal(error: unknown) {
  nextNavigation.unstable_rethrow?.(error);
}

function isOutsideRequestScope(error: unknown) {
  return error instanceof Error && error.message.includes("outside a request scope");
}

async function readRequestPreferences() {
  try {
    const cookieLocale = (await nextHeaders.cookies()).get(LOCALE_COOKIE_NAME)?.value;
    const acceptLanguage = (await nextHeaders.headers()).get("accept-language");
    return { cookieLocale, acceptLanguage };
  } catch (error) {
    rethrowNextInternal(error);
    if (isOutsideRequestScope(error)) return null;
    throw error;
  }
}

async function readUserLocale() {
  try {
    return (await getSessionUser())?.locale;
  } catch (error) {
    rethrowNextInternal(error);
    console.error("Could not load the user's language; using cookie and browser language.", error);
    return undefined;
  }
}

/** UI locale of the current request; `"en"` outside a request scope. */
export async function getServerLocale(): Promise<UiLocale> {
  const preferences = await readRequestPreferences();
  if (!preferences) return DEFAULT_UI_LOCALE;
  return resolveLocale({ userLocale: await readUserLocale(), ...preferences });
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
