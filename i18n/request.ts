import { getRequestConfig } from "next-intl/server";
import { IntlErrorCode } from "next-intl";
import { cookies } from "next/headers";
import { getSessionUser } from "@/lib/auth/dal";
import { prisma } from "@/lib/prisma";
import { LOCALE_COOKIE_NAME } from "@/lib/i18n/constants";
import { DEFAULT_UI_LOCALE, isUiLocale, type UiLocale } from "@/lib/i18n/locales";
import { englishFallback, loadMessages } from "@/lib/i18n/messages";

async function resolveLocale(): Promise<UiLocale> {
  const cookieLocale = (await cookies()).get(LOCALE_COOKIE_NAME)?.value;
  return isUiLocale(cookieLocale) ? cookieLocale : DEFAULT_UI_LOCALE;
}

async function resolveTimeZone(): Promise<string> {
  const user = await getSessionUser();
  if (!user) return "UTC";
  const ward = await prisma.ward.findUnique({
    where: { id: user.ward_id },
    select: { time_zone: true },
  });
  return ward?.time_zone || "UTC";
}

export default getRequestConfig(async () => {
  const locale = await resolveLocale();
  return {
    locale,
    messages: await loadMessages(locale),
    timeZone: await resolveTimeZone(),
    getMessageFallback: ({ key, namespace }) => englishFallback(key, namespace),
    onError: (error) => {
      if (error.code === IntlErrorCode.MISSING_MESSAGE) {
        console.warn(`[i18n] ${error.message}`);
        return;
      }
      console.error(error);
    },
  };
});
