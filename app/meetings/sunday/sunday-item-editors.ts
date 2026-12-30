import type { useTranslations } from "next-intl";
import type { SundayMeetingItemType } from "@/lib/sunday-meetings/types";

/** `useTranslations("sundayMeetings")` result. */
export type SundayTranslator = ReturnType<typeof useTranslations<"sundayMeetings">>;

/** Types whose row carries one person; talk/prayer keep their history indicator. */
export const PERSON_EDITORS: Partial<
  Record<
    SundayMeetingItemType,
    { speakerTitle?: boolean; history?: "speaker" | "prayer" }
  >
> = {
  prayer: { history: "prayer" },
  talk: { speakerTitle: true, history: "speaker" },
  sacrament_blessing: {},
  sacrament_passing: {},
  primary_presentation: {},
  sustain: {},
  calling_release: {},
  priesthood_aaronic_inform: {},
  child_naming_blessing: {},
  member_welcome: {},
  convert_confirmation: {},
  custom_program: {},
};

export function personTitle(type: SundayMeetingItemType, t: SundayTranslator): string {
  return PERSON_EDITORS[type]?.speakerTitle ? t("editors.speaker") : t(`items.${type}`);
}

/** Dialog label of the item text; null when the type has no text editor. */
export function contentLabel(type: SundayMeetingItemType, t: SundayTranslator): string | null {
  if (type === "talk") return t("editors.talkTopic");
  if (
    [
      "prayer",
      "sacrament_blessing",
      "sacrament_passing",
      "hymn",
      "transition",
      "convert_confirmation",
      "member_welcome",
      "child_naming_blessing",
    ].includes(type)
  )
    return null;
  if (type === "ward_business" || type === "conductor_text")
    return t(`items.${type}`);
  return t("editors.itemDetails");
}
/**
 * Label used inside a sentence ("Add speaker"). German nouns stay capitalised;
 * elsewhere the first letter is lowercased unless the label starts with an acronym.
 */
export function inlineLabel(label: string, locale: string): string {
  if (locale === "de" || label.length < 2) return label;
  const [first, second] = label;
  return second === second.toLowerCase() ? first.toLowerCase() + label.slice(1) : label;
}
