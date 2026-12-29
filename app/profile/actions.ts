"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { authenticatedAction } from "@/lib/auth/action";
import type { SessionIdentity } from "@/lib/auth/action-result";
import { getSessionUser } from "@/lib/auth/dal";
import { prisma } from "@/lib/prisma";
import { LOCALE_COOKIE_NAME } from "@/lib/i18n/constants";
import { isDateFormat, isUiLocale } from "@/lib/i18n/locales";
import {
  localeCookieOptions,
  saveUserLocale,
  saveUserProfile,
} from "@/lib/i18n/preferences";

type PreferenceResult = { ok: true } | { ok: false; error: string };

type ProfileInput = { name: string; locale: string; dateFormat: string };

const MAX_NAME_LENGTH = 100;

/** Works signed out too, so it is not wrapped in `authenticatedAction`. */
export async function setLanguage(locale: string): Promise<PreferenceResult> {
  if (!isUiLocale(locale)) {
    return { ok: false, error: "Please select a supported language." };
  }
  const user = await getSessionUser();
  if (user) await saveUserLocale(prisma, user.id, locale);
  (await cookies()).set(LOCALE_COOKIE_NAME, locale, localeCookieOptions);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function updateProfile(
  identity: SessionIdentity | null,
  input: ProfileInput,
) {
  return authenticatedAction(
    identity,
    async (user): Promise<PreferenceResult> => {
      if (typeof input !== "object" || input === null || Array.isArray(input)) {
        return { ok: false, error: "Please fill in your profile." };
      }
      const name = typeof input.name === "string" ? input.name.trim() : "";
      if (!name) return { ok: false, error: "Please enter your name." };
      if (name.length > MAX_NAME_LENGTH) {
        return {
          ok: false,
          error: `Please keep your name to ${MAX_NAME_LENGTH} characters or fewer.`,
        };
      }
      if (!isUiLocale(input.locale)) {
        return { ok: false, error: "Please select a supported language." };
      }
      if (!isDateFormat(input.dateFormat)) {
        return { ok: false, error: "Please select a supported date format." };
      }

      await saveUserProfile(prisma, user.id, {
        name,
        locale: input.locale,
        dateFormat: input.dateFormat,
      });
      (await cookies()).set(
        LOCALE_COOKIE_NAME,
        input.locale,
        localeCookieOptions,
      );
      revalidatePath("/", "layout");
      return { ok: true };
    },
  );
}
