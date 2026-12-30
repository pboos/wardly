import type { PrismaClient } from "@/generated/prisma/client";
import { LOCALE_COOKIE_MAX_AGE_SECONDS } from "@/lib/auth/constants";
import { isUiLocale, type DateFormat, type UiLocale } from "./locales";

type UserDb = Pick<PrismaClient, "user">;

export const localeCookieOptions = {
  path: "/",
  maxAge: LOCALE_COOKIE_MAX_AGE_SECONDS,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  // Not secret; readable so client code may use it later.
  httpOnly: false,
};

/** Saves the cookie locale only while the profile has none. Returns whether it saved. */
export async function adoptCookieLocale(
  db: UserDb,
  userId: string,
  cookieValue: string | undefined,
): Promise<boolean> {
  if (!isUiLocale(cookieValue)) return false;
  const { count } = await db.user.updateMany({
    where: { id: userId, locale: null },
    data: { locale: cookieValue, updated_at: new Date() },
  });
  return count > 0;
}

export async function saveUserLocale(
  db: UserDb,
  userId: string,
  locale: UiLocale,
) {
  await db.user.update({
    where: { id: userId },
    data: { locale, updated_at: new Date() },
  });
}

export async function saveUserProfile(
  db: UserDb,
  userId: string,
  profile: { name: string; locale: UiLocale; dateFormat: DateFormat },
) {
  await db.user.update({
    where: { id: userId },
    data: {
      name: profile.name,
      locale: profile.locale,
      date_format: profile.dateFormat,
      updated_at: new Date(),
    },
  });
}
