import "server-only";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { LOCALE_COOKIE_NAME } from "@/lib/auth/constants";
import { adoptCookieLocale } from "./preferences";

/** Keeps a language picked before sign-in when the profile has none yet. Best-effort: never fails sign-in. */
export async function adoptLocaleCookieOnSignIn(userId: string) {
  try {
    const cookieValue = (await cookies()).get(LOCALE_COOKIE_NAME)?.value;
    await adoptCookieLocale(prisma, userId, cookieValue);
  } catch (error) {
    console.error("[i18n] Could not adopt the locale cookie on sign-in:", error);
  }
}