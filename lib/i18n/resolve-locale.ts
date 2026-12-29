import { DEFAULT_UI_LOCALE, isUiLocale, type UiLocale } from "./locales";

const LANGUAGE_RANGE = /^([A-Za-z]{1,8})(?:-[A-Za-z0-9]{1,8})*$/;
const QUALITY = /^q=(0(?:\.\d{0,3})?|1(?:\.0{0,3})?)$/i;

export function matchAcceptLanguage(header: string | null): UiLocale | undefined {
  if (!header) return undefined;
  try {
    const ranges: { locale: UiLocale; quality: number; index: number }[] = [];
    header.split(",").forEach((part, index) => {
      const [tag, ...params] = part.trim().split(";").map((p) => p.trim());
      const match = LANGUAGE_RANGE.exec(tag ?? "");
      if (!match) return;
      let quality = 1;
      for (const param of params) {
        const q = QUALITY.exec(param);
        if (q) quality = Number(q[1]);
      }
      const primary = match[1].toLowerCase();
      if (quality > 0 && isUiLocale(primary)) {
        ranges.push({ locale: primary, quality, index });
      }
    });
    ranges.sort((a, b) => b.quality - a.quality || a.index - b.index);
    return ranges[0]?.locale;
  } catch {
    return undefined;
  }
}

export function resolveLocale(input: {
  userLocale: string | null | undefined;
  cookieLocale: string | undefined;
  acceptLanguage: string | null;
}): UiLocale {
  if (isUiLocale(input.userLocale)) return input.userLocale;
  if (isUiLocale(input.cookieLocale)) return input.cookieLocale;
  return matchAcceptLanguage(input.acceptLanguage) ?? DEFAULT_UI_LOCALE;
}
