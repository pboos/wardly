"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { isHymnLocale } from "@/lib/hymns/locales";
import { isIanaTimeZone, isMeetingTime } from "@/lib/tasks/reminder-schedule";
import {
  isValidEmailAddress,
  normalizeEmailAddress,
} from "@/lib/email-address";
import { setupTokenMatches } from "@/lib/auth/setup-token";

export async function setupInitialWard(formData: FormData) {
  if (!setupTokenMatches(formData.get("setupToken"))) {
    throw new Error("Invalid setup token.");
  }

  // Guard: if a ward already exists, refuse to create another
  const existing = await prisma.ward.count();
  if (existing > 0) {
    throw new Error("Setup has already been completed.");
  }

  const wardName = String(formData.get("wardName") ?? "").trim();
  const contentLocale = formData.get("contentLocale");
  const timeZone = formData.get("timeZone");
  const sacramentStartTime = formData.get("sacramentStartTime");
  const userName = String(formData.get("userName") ?? "").trim();
  const userEmail = normalizeEmailAddress(formData.get("userEmail"));

  // Basic validation
  if (!wardName || !userName || !userEmail) {
    throw new Error("All fields are required.");
  }

  if (!isHymnLocale(contentLocale)) {
    throw new Error("Please select a supported ward language.");
  }
  if (!isIanaTimeZone(timeZone)) {
    throw new Error("Please select a valid IANA time zone.");
  }
  if (!isMeetingTime(sacramentStartTime)) {
    throw new Error("Please enter a valid sacrament meeting start time.");
  }

  if (!isValidEmailAddress(userEmail)) {
    throw new Error("Please enter a valid email address.");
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
