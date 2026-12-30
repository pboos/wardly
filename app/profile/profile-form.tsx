"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { FlagIcon } from "@/components/flag-icon";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAppMutation } from "@/lib/actions/use-app-mutation";
import { formatCalendarDate } from "@/lib/i18n/format-date";
import {
  DATE_FORMATS,
  UI_LANGUAGES,
  isDateFormat,
  isUiLocale,
  type DateFormat,
  type UiLocale,
} from "@/lib/i18n/locales";
import { updateProfile as updateProfileAction } from "./actions";

const NAME_MAX_LENGTH = 100;

export function ProfileForm({
  profile,
  today,
  timeZone,
}: {
  profile: { name: string; locale: UiLocale; dateFormat: DateFormat };
  /** Today's ward-local calendar day as `YYYY-MM-DD`. */
  today: string;
  timeZone: string;
}) {
  const t = useTranslations("profile");
  const router = useRouter();
  const { execute: updateProfile } = useAppMutation(updateProfileAction);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState(profile.name);
  const [locale, setLocale] = useState<UiLocale>(profile.locale);
  const [dateFormat, setDateFormat] = useState<DateFormat>(profile.dateFormat);

  const pattern = (format: Exclude<DateFormat, "auto">) =>
    format
      .replace("yyyy", t("patternYear"))
      .replace("dd", t("patternDay"))
      .replace("MM", t("patternMonth"));

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (pending) return;
        setError(null);
        startTransition(async () => {
          try {
            const result = await updateProfile({ name, locale, dateFormat });
            if (!result.ok) {
              setError(result.error);
              return;
            }
            toast.success(t("saved"));
            router.refresh();
          } catch {
            setError(t("saveError"));
          }
        });
      }}
    >
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="profileName">{t("name")}</FieldLabel>
          <Input
            id="profileName"
            name="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={NAME_MAX_LENGTH}
            autoComplete="name"
            required
            disabled={pending}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="profileLocale">{t("language")}</FieldLabel>
          <Select
            value={locale}
            onValueChange={(value) => {
              if (isUiLocale(value)) setLocale(value);
            }}
            disabled={pending}
          >
            <SelectTrigger id="profileLocale" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {UI_LANGUAGES.map((language) => (
                  <SelectItem
                    key={language.locale}
                    value={language.locale}
                    className="min-h-11"
                  >
                    <FlagIcon flag={language.flag} />
                    <span lang={language.locale}>{language.label}</span>
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>
        <Field>
          <FieldLabel htmlFor="profileDateFormat">{t("dateFormat")}</FieldLabel>
          <Select
            value={dateFormat}
            onValueChange={(value) => {
              if (isDateFormat(value)) setDateFormat(value);
            }}
            disabled={pending}
          >
            <SelectTrigger id="profileDateFormat" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {DATE_FORMATS.map((format) => {
                  const example = formatCalendarDate(today, {
                    locale,
                    dateFormat: format,
                  });
                  return (
                    <SelectItem key={format} value={format} className="min-h-11">
                      {format === "auto" ? (
                        <span className="truncate">
                          {t("dateFormatAuto")}
                          <span className="text-muted-foreground">
                            {" · "}
                            {example}
                          </span>
                        </span>
                      ) : (
                        <span className="truncate">
                          {example}
                          <span className="text-muted-foreground">
                            {" · "}
                            {pattern(format)}
                          </span>
                        </span>
                      )}
                    </SelectItem>
                  );
                })}
              </SelectGroup>
            </SelectContent>
          </Select>
          <FieldDescription>{t("timeZoneNote", { timeZone })}</FieldDescription>
        </Field>
        {error && <FieldError>{error}</FieldError>}
        <Button type="submit" disabled={pending} className="self-start">
          {pending ? t("saving") : t("save")}
        </Button>
      </FieldGroup>
    </form>
  );
}
