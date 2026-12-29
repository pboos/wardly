import "server-only";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { LOCALE_COOKIE_NAME } from "./constants";
import { adoptCookieLocale } from "./preferences";

/** Keeps a language picked before sign-in when the profile has none yet. */
export async function adoptLocaleCookieOnSignIn(userId: string) {
  const cookieValue = (await cookies()).get(LOCALE_COOKIE_NAME)?.value;
  await adoptCookieLocale(prisma, userId, cookieValue);
}
