import { getLocale, getTimeZone, getTranslations } from "next-intl/server";
import { getCurrentUser } from "@/lib/auth/dal";
import {
  DEFAULT_UI_LOCALE,
  isDateFormat,
  isUiLocale,
} from "@/lib/i18n/locales";
import { localToday } from "@/lib/sunday-meetings/calendar";
import { ProfileForm } from "./profile-form";

export default async function ProfilePage() {
  const user = await getCurrentUser();
  const t = await getTranslations("profile");
  const locale = await getLocale();
  const timeZone = await getTimeZone();

  return (
    <div className="flex max-w-xl flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">{t("title")}</h1>
        <p className="text-muted-foreground">{t("description")}</p>
      </div>
      <ProfileForm
        profile={{
          name: user.name,
          locale: isUiLocale(user.locale)
            ? user.locale
            : isUiLocale(locale)
              ? locale
              : DEFAULT_UI_LOCALE,
          dateFormat: isDateFormat(user.date_format) ? user.date_format : "auto",
        }}
        today={localToday(timeZone)}
        timeZone={timeZone}
      />
    </div>
  );
}
