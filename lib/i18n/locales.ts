export const UI_LOCALES = ["en", "de", "fr", "it", "es", "pt"] as const;

export type UiLocale = (typeof UI_LOCALES)[number];

export const DEFAULT_UI_LOCALE: UiLocale = "en";

export function isUiLocale(value: unknown): value is UiLocale {
  return (
    typeof value === "string" &&
    (UI_LOCALES as readonly string[]).includes(value)
  );
}

/** BCP 47 tag for `lang` attributes; our German is Swiss Standard German and our Portuguese is Brazilian. */
export function htmlLang(locale: string): string {
  if (locale === "de") return "de-CH";
  if (locale === "pt") return "pt-BR";
  return locale;
}

export type UiLanguageFlag = "GB" | "DE" | "FR" | "IT" | "ES" | "PT";

export const UI_LANGUAGES: {
  locale: UiLocale;
  label: string;
  flag: UiLanguageFlag;
}[] = [
  { locale: "en", label: "English", flag: "GB" },
  { locale: "de", label: "Deutsch", flag: "DE" },
  { locale: "fr", label: "Français", flag: "FR" },
  { locale: "it", label: "Italiano", flag: "IT" },
  { locale: "es", label: "Español", flag: "ES" },
  { locale: "pt", label: "Português", flag: "PT" },
];

export const DATE_FORMATS = [
  "auto",
  "dd.MM.yyyy",
  "dd/MM/yyyy",
  "MM/dd/yyyy",
  "yyyy-MM-dd",
] as const;

export type DateFormat = (typeof DATE_FORMATS)[number];

export function isDateFormat(value: unknown): value is DateFormat {
  return (
    typeof value === "string" &&
    (DATE_FORMATS as readonly string[]).includes(value)
  );
}

/** Language of an email: the recipient's saved language, then the ward content language, then English. */
export function emailLocale(
  user: { locale: string | null },
  ward: { content_locale: string },
): UiLocale {
  if (isUiLocale(user.locale)) return user.locale;
  if (isUiLocale(ward.content_locale)) return ward.content_locale;
  return DEFAULT_UI_LOCALE;
}
