"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { authenticatedAction } from "@/lib/auth/action";
import type { SessionIdentity } from "@/lib/auth/action-result";
import { getSessionUser } from "@/lib/auth/dal";
import { prisma } from "@/lib/prisma";
import { LOCALE_COOKIE_NAME } from "@/lib/auth/constants";
import { isDateFormat, isUiLocale } from "@/lib/i18n/locales";
import {
  localeCookieOptions,
  saveUserLocale,
  saveUserProfile,
} from "@/lib/i18n/preferences";
import type { Messages } from "@/lib/i18n/messages";
import { getServerTranslator } from "@/lib/i18n/server-translator";

type PreferenceResult = { ok: true } | { ok: false; error: string };

type ProfileInput = { name: string; locale: string; dateFormat: string };

const MAX_NAME_LENGTH = 100;

async function profileError(key: keyof Messages["profile"]): Promise<PreferenceResult> {
  const t = await getServerTranslator("profile");
  return { ok: false, error: t(key) };
}

/** Works signed out too, so it is not wrapped in `authenticatedAction`. */
export async function setLanguage(locale: string): Promise<PreferenceResult> {
  if (!isUiLocale(locale)) {
    return profileError("unsupportedLanguage");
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
        return profileError("fillIn");
      }
      const name = typeof input.name === "string" ? input.name.trim() : "";
      if (!name) return profileError("nameRequired");
      if (name.length > MAX_NAME_LENGTH) {
        const t = await getServerTranslator("profile");
        return { ok: false, error: t("nameTooLong", { max: MAX_NAME_LENGTH }) };
      }
      if (!isUiLocale(input.locale)) {
        return profileError("unsupportedLanguage");
      }
      if (!isDateFormat(input.dateFormat)) {
        return profileError("unsupportedDateFormat");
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
