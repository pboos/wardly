import { getRequestConfig } from "next-intl/server";
import { IntlErrorCode } from "next-intl";
import { cookies, headers } from "next/headers";
import { getSessionUser } from "@/lib/auth/dal";
import { prisma } from "@/lib/prisma";
import { LOCALE_COOKIE_NAME } from "@/lib/auth/constants";
import { englishFallback, loadMessages } from "@/lib/i18n/messages";
import { resolveLocale } from "@/lib/i18n/resolve-locale";

async function resolveTimeZone(wardId: string | undefined): Promise<string> {
  if (!wardId) return "UTC";
  const ward = await prisma.ward.findUnique({
    where: { id: wardId },
    select: { time_zone: true },
  });
  return ward?.time_zone || "UTC";
}

export default getRequestConfig(async () => {
  const user = await getSessionUser();
  const locale = resolveLocale({
    userLocale: user?.locale,
    cookieLocale: (await cookies()).get(LOCALE_COOKIE_NAME)?.value,
    acceptLanguage: (await headers()).get("accept-language"),
  });
  return {
    locale,
    messages: await loadMessages(locale),
    timeZone: await resolveTimeZone(user?.ward_id),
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
