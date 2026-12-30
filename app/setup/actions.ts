"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { isHymnLocale } from "@/lib/hymns/locales";
import { isIanaTimeZone, isMeetingTime } from "@/lib/tasks/reminder-schedule";
import type { Messages } from "@/lib/i18n/messages";
import { getServerTranslator } from "@/lib/i18n/server-translator";
import {
  isValidEmailAddress,
  normalizeEmailAddress,
} from "@/lib/email-address";
import { setupTokenMatches } from "@/lib/auth/setup-token";

export type SetupState = { error: string | null };

/** Returned, not thrown: Next.js redacts thrown server-action messages in production. */
async function setupError(key: keyof Messages["setup"]): Promise<SetupState> {
  return { error: (await getServerTranslator("setup"))(key) };
}

export async function setupInitialWard(
  _previous: SetupState,
  formData: FormData,
): Promise<SetupState> {
  if (!setupTokenMatches(formData.get("setupToken"))) {
    return setupError("invalidSetupToken");
  }

  // Guard: if a ward already exists, refuse to create another
  const existing = await prisma.ward.count();
  if (existing > 0) {
    return setupError("alreadyCompleted");
  }

  const wardName = String(formData.get("wardName") ?? "").trim();
  const contentLocale = formData.get("contentLocale");
  const timeZone = formData.get("timeZone");
  const sacramentStartTime = formData.get("sacramentStartTime");
  const userName = String(formData.get("userName") ?? "").trim();
  const userEmail = normalizeEmailAddress(formData.get("userEmail"));

  // Basic validation
  if (!wardName || !userName || !userEmail) {
    return setupError("allFieldsRequired");
  }

  if (!isHymnLocale(contentLocale)) {
    return setupError("invalidWardLanguage");
  }
  if (!isIanaTimeZone(timeZone)) {
    return setupError("invalidTimeZone");
  }
  if (!isMeetingTime(sacramentStartTime)) {
    return setupError("invalidStartTime");
  }

  if (!isValidEmailAddress(userEmail)) {
    return setupError("invalidEmail");
  }

  // Create the ward + first user in a transaction
  await prisma.$transaction(async (tx) => {
    const ward = await tx.ward.create({
      data: {
        name: wardName,
        content_locale: contentLocale,
        time_zone: timeZone,
        sacrament_start_time: sacramentStartTime,
      },
    });

    await tx.user.create({
      data: {
        ward_id: ward.id,
        name: userName,
        email: userEmail,
      },
    });
  });

  redirect("/login");
}
