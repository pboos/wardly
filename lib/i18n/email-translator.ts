import { createTranslator } from "next-intl";
import type { UiLocale } from "./locales";
import { englishFallback, loadMessages, type Messages } from "./messages";

/** Root translator for emails; works without a request (cron, scheduler, tests). */
export async function getEmailTranslator(locale: UiLocale) {
  return createTranslator<Messages>({
    locale,
    messages: await loadMessages(locale),
    getMessageFallback: ({ key, namespace }) => englishFallback(key, namespace),
  });
}

export type EmailTranslator = Awaited<ReturnType<typeof getEmailTranslator>>;
