"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { isHymnLocale } from "@/lib/hymns/locales";
import { isIanaTimeZone, isMeetingTime } from "@/lib/tasks/reminder-schedule";
import type { Messages } from "@/lib/i18n/messages";
import { getServerTranslator } from "@/lib/i18n/server-translator";

async function setupError(key: keyof Messages["setup"]) {
  return new Error((await getServerTranslator("setup"))(key));
}

export async function setupInitialWard(formData: FormData) {
  // Guard: if a ward already exists, refuse to create another
  const existing = await prisma.ward.count();
  if (existing > 0) {
    throw await setupError("alreadyCompleted");
  }

  const wardName = String(formData.get("wardName") ?? "").trim();
  const contentLocale = formData.get("contentLocale");
  const timeZone = formData.get("timeZone");
  const sacramentStartTime = formData.get("sacramentStartTime");
  const userName = String(formData.get("userName") ?? "").trim();
  const userEmail = String(formData.get("userEmail") ?? "")
    .trim()
    .toLowerCase();

  // Basic validation
  if (!wardName || !userName || !userEmail) {
    throw await setupError("allFieldsRequired");
  }

  if (!isHymnLocale(contentLocale)) {
    throw await setupError("invalidWardLanguage");
  }
  if (!isIanaTimeZone(timeZone)) {
    throw await setupError("invalidTimeZone");
  }
  if (!isMeetingTime(sacramentStartTime)) {
    throw await setupError("invalidStartTime");
  }

  // Email format check (simple)
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(userEmail)) {
    throw await setupError("invalidEmail");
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
