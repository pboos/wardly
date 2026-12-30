import { createTranslator } from "next-intl";
import en from "../../messages/en.json" with { type: "json" };
import type { LeadershipTranslate } from "./rule-label";
import { suggestionText, type SuggestionText } from "./suggestion-text";
import type { Suggestion } from "./suggestions";

/** Resolves the text stored when a suggestion is added (the adding user's UI language). */
export type SuggestionLocalizer = (suggestion: Suggestion) => SuggestionText;

const english = createTranslator({ locale: "en", messages: en, namespace: "leadershipMeetings" });

/** Default for callers without a request (tests, scripts): English catalog text. */
export const englishSuggestionText: SuggestionLocalizer = (suggestion) =>
  suggestionText(suggestion, english as unknown as LeadershipTranslate, "en");
