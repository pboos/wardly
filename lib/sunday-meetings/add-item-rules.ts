import {
  SUNDAY_MEETING_ITEM_TYPES,
  type SundayMeetingItemType,
  type SundayMeetingSection,
} from "./types.ts";

/** Placement rules for new extra agenda items only; moves remain unrestricted. */
const ADD_ITEM_SECTIONS: Partial<
  Record<SundayMeetingItemType, readonly SundayMeetingSection[]>
> = {
  hymn: ["opening", "closing", "sacrament", "program"],
  prayer: ["opening", "closing"],
  musical_number: ["opening", "program", "closing"],
  sacrament_blessing: ["sacrament"],
  sacrament_passing: ["sacrament"],
  talk: ["program"],
  primary_presentation: ["program"],
  child_naming_blessing: ["business"],
  convert_confirmation: ["business"],
  announcement: ["opening"],
  ward_business: ["business"],
  custom_program: ["program"],
  transition: ["program"],
  conductor_text: ["opening", "business", "sacrament", "program", "closing"],
};

export function canAddAgendaItem(
  type: SundayMeetingItemType,
  section: SundayMeetingSection,
): boolean {
  return ADD_ITEM_SECTIONS[type]?.includes(section) ?? false;
}

const CONTENTLESS_ADD_ITEM_TYPES: readonly SundayMeetingItemType[] = [
  "hymn",
  "prayer",
  "sacrament_blessing",
  "sacrament_passing",
  "transition",
  "convert_confirmation",
  "child_naming_blessing",
];

export function addItemSupportsContent(type: SundayMeetingItemType): boolean {
  return !CONTENTLESS_ADD_ITEM_TYPES.includes(type);
}

/**
 * Stored content for a new extra item. Empty drafts stay null so no UI-language
 * label is persisted; displays and the leading script supply their own fallback.
 */
export function addItemContent(
  type: SundayMeetingItemType,
  draft: string,
): string | null {
  return addItemSupportsContent(type) ? draft.trim() || null : null;
}

export function addableAgendaItemTypes(section: SundayMeetingSection) {
  return SUNDAY_MEETING_ITEM_TYPES.filter((type) =>
    canAddAgendaItem(type, section),
  );
}
