import "server-only";
import { createTranslator, type NamespaceKeys, type NestedKeyOf } from "next-intl";
import * as nextHeaders from "next/headers";
import * as nextNavigation from "next/navigation";
import { getSessionUser } from "@/lib/auth/dal";
import { LOCALE_COOKIE_NAME } from "@/lib/auth/constants";
import { DEFAULT_UI_LOCALE, isUiLocale, type UiLocale } from "./locales";
import { englishFallback, loadMessages, type Messages } from "./messages";
import { matchAcceptLanguage, resolveLocale } from "./resolve-locale";

// Namespace imports: test stubs of these modules may export only part of the API.
function rethrowNextInternal(error: unknown) {
  nextNavigation.unstable_rethrow?.(error);
}

// Next.js tags this error with code E251; the docs slug and wording are fallbacks.
function isOutsideRequestScope(error: unknown) {
  if (!(error instanceof Error)) return false;
  if ((error as { __NEXT_ERROR_CODE?: unknown }).__NEXT_ERROR_CODE === "E251") return true;
  return /next-dynamic-api-wrong-context|outside a request scope/.test(error.message);
}

async function readRequestPreferences() {
  // Probe with headers() alone so only "no request" errors can select the fallback.
  let requestHeaders: Awaited<ReturnType<typeof nextHeaders.headers>>;
  try {
    requestHeaders = await nextHeaders.headers();
  } catch (error) {
    rethrowNextInternal(error);
    if (isOutsideRequestScope(error)) return null;
    throw error;
  }
  const cookieLocale = (await nextHeaders.cookies()).get(LOCALE_COOKIE_NAME)?.value;
  return { cookieLocale, acceptLanguage: requestHeaders.get("accept-language") };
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

/** Language the browser asks for (cookie, then Accept-Language); undefined when it states none or outside a request. */
export async function getRequestLocalePreference(): Promise<UiLocale | undefined> {
  const preferences = await readRequestPreferences();
  if (!preferences) return undefined;
  if (isUiLocale(preferences.cookieLocale)) return preferences.cookieLocale;
  return matchAcceptLanguage(preferences.acceptLanguage);
}

/**
 * Translator for server actions and route handlers. Pass `locale` when it is already known
 * or there is no request; otherwise it is resolved from the request (English outside one).
 */
export async function getServerTranslator<
  Namespace extends NamespaceKeys<Messages, NestedKeyOf<Messages>> = never,
>(namespace?: Namespace, locale?: UiLocale) {
  locale ??= await getServerLocale();
  return createTranslator<Messages, Namespace>({
    locale,
    messages: await loadMessages(locale),
    namespace,
    getMessageFallback: ({ key, namespace }) => englishFallback(key, namespace),
  });
}
