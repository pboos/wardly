import { formatRuleLabel, type LeadershipTranslate } from "./rule-label";
import { sourceUrl, type Suggestion } from "./suggestions";

export type SuggestionText = { title: string; detail: string; instructions: string };

/** Catalog text for a suggestion from the `leadershipMeetings.catalog` messages. */
export function suggestionText(
  suggestion: Suggestion,
  t: LeadershipTranslate,
  locale: string,
): SuggestionText {
  const detail = t(`catalog.items.${suggestion.key}.detail`);
  return {
    title: t(`catalog.items.${suggestion.key}.title`),
    detail,
    instructions: t("catalog.instructions", {
      detail,
      frequency: suggestion.frequency,
      rule: formatRuleLabel(suggestion.recurrence, t, locale),
      reference: suggestion.reference,
      url: sourceUrl(suggestion, locale),
    }),
  };
}
