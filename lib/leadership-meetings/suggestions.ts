import type { CalendarRule } from "./calendar";
import type { MeetingKind } from "./types";
const handbook =
  "https://www.churchofjesuschrist.org/study/manual/general-handbook/";
export type Suggestion = {
  key: string;
  repeatable?: boolean;
  supportsTasks?: boolean;
  duration: number;
  recurrence: CalendarRule;
  source: string;
  reference: string;
  /** Selects the frequency wording in `leadershipMeetings.catalog`. */
  frequency: "suggested" | "handbook";
  kinds: MeetingKind[];
};
const both: MeetingKind[] = ["bishopric", "ward_council"];
const every: CalendarRule = { version: 1, kind: "every_meeting" };
const monthly: CalendarRule = {
  version: 1,
  kind: "months",
  interval: 1,
  day: 15,
};
const quarter: CalendarRule = {
  version: 1,
  kind: "months",
  interval: 3,
  day: 10,
};
const annual: CalendarRule = { version: 1, kind: "annual", month: 11, day: 1 };
export const SUGGESTIONS: Suggestion[] = [
  {
    key: "prayer",
    supportsTasks: false,
    repeatable: true,
    duration: 1,
    recurrence: every,
    source: "29-meetings-in-the-church",
    reference: "29.6",
    frequency: "suggested",
    kinds: both,
  },
  {
    key: "spiritual-thought",
    supportsTasks: false,
    duration: 2,
    recurrence: every,
    source: "29-meetings-in-the-church",
    reference: "29.2.4–29.2.5",
    frequency: "suggested",
    kinds: both,
  },
  {
    key: "assignments",
    duration: 5,
    recurrence: every,
    source: "4-leadership-in-the-church-of-jesus-christ",
    reference: "4.4",
    frequency: "suggested",
    kinds: both,
  },
  {
    key: "upcoming-sundays",
    duration: 5,
    recurrence: every,
    source: "29-meetings-in-the-church",
    reference: "29.2.4–29.2.5",
    frequency: "suggested",
    kinds: both,
  },
  {
    key: "youth",
    duration: 10,
    recurrence: every,
    source: "7",
    reference: "7.1–7.2",
    frequency: "suggested",
    kinds: ["bishopric"],
  },
  {
    key: "council-youth",
    duration: 10,
    recurrence: monthly,
    source: "29-meetings-in-the-church",
    reference: "29.2.5",
    frequency: "suggested",
    kinds: ["ward_council"],
  },
  {
    key: "people",
    duration: 10,
    recurrence: every,
    source: "29-meetings-in-the-church",
    reference: "29.2.4–29.2.5",
    frequency: "suggested",
    kinds: both,
  },
  {
    key: "callings",
    duration: 8,
    recurrence: every,
    source: "29-meetings-in-the-church",
    reference: "29.2.4",
    frequency: "suggested",
    kinds: ["bishopric"],
  },
  {
    key: "ordinances",
    duration: 5,
    recurrence: every,
    source: "29-meetings-in-the-church",
    reference: "29.2.4",
    frequency: "suggested",
    kinds: ["bishopric"],
  },
  {
    key: "finance",
    duration: 5,
    recurrence: monthly,
    source: "34-finances-and-audits",
    reference: "34.2",
    frequency: "handbook",
    kinds: ["bishopric"],
  },
  {
    key: "report",
    duration: 5,
    recurrence: quarter,
    source: "33-records-and-reports",
    reference: "33.5.1.3",
    frequency: "handbook",
    kinds: ["bishopric"],
  },
  {
    key: "ministering",
    duration: 8,
    recurrence: quarter,
    source: "21-ministering",
    reference: "21.3–21.4",
    frequency: "handbook",
    kinds: ["bishopric"],
  },
  {
    key: "budget",
    duration: 15,
    recurrence: annual,
    source: "34-finances-and-audits",
    reference: "34.6.1",
    frequency: "suggested",
    kinds: ["bishopric"],
  },
  {
    key: "annual-calendar",
    duration: 10,
    recurrence: annual,
    source: "20-activities",
    reference: "20.2.5",
    frequency: "suggested",
    kinds: both,
  },
  {
    key: "tithing",
    duration: 8,
    recurrence: { ...annual, month: 8, day: 15 },
    source: "34-finances-and-audits",
    reference: "34.3",
    frequency: "suggested",
    kinds: ["bishopric"],
  },
  {
    key: "audit",
    duration: 8,
    recurrence: { ...monthly, interval: 6 },
    source: "34-finances-and-audits",
    reference: "34.7",
    frequency: "handbook",
    kinds: ["bishopric"],
  },
  {
    key: "gospel",
    duration: 10,
    recurrence: every,
    source: "23",
    reference: "23.6.5–23.6.6",
    frequency: "suggested",
    kinds: ["ward_council"],
  },
  {
    key: "temple",
    duration: 8,
    recurrence: monthly,
    source: "25-temple-and-family-history-work",
    reference: "25.2.6",
    frequency: "suggested",
    kinds: ["ward_council"],
  },
  {
    key: "self-reliance",
    duration: 8,
    recurrence: monthly,
    source: "22-providing-for-temporal-needs",
    reference: "22",
    frequency: "suggested",
    kinds: ["ward_council"],
  },
  {
    key: "priorities",
    duration: 10,
    recurrence: quarter,
    source: "29-meetings-in-the-church",
    reference: "29.2.5",
    frequency: "suggested",
    kinds: ["ward_council"],
  },
  {
    key: "presentation",
    duration: 8,
    recurrence: { ...annual, month: 9, day: 1 },
    source: "12-primary",
    reference: "12.1.6",
    frequency: "suggested",
    kinds: ["bishopric"],
  },
  {
    key: "conference",
    duration: 8,
    recurrence: { ...annual, month: 1, day: 15 },
    source: "29-meetings-in-the-church",
    reference: "29.2.3",
    frequency: "suggested",
    kinds: both,
  },
  {
    key: "annual-plans",
    duration: 15,
    recurrence: annual,
    source: "4-leadership-in-the-church-of-jesus-christ",
    reference: "4.4",
    frequency: "suggested",
    kinds: ["ward_council"],
  },
];
const HANDBOOK_LANGUAGES: Record<string, string> = {
  de: "deu",
  fr: "fra",
  it: "ita",
  es: "spa",
  pt: "por",
};
export function sourceUrl(suggestion: Suggestion, locale = "en") {
  return `${handbook}${suggestion.source}?lang=${HANDBOOK_LANGUAGES[locale] ?? "eng"}`;
}

export function canonicalSuggestionKey(key: string | null) {
  return key === "opening" || key === "closing" ? "prayer" : key;
}
export function suggestionsForKind(kind: MeetingKind) {
  return SUGGESTIONS.filter((suggestion) => suggestion.kinds.includes(kind));
}
export function suggestionAnchor(key: string, date: string) {
  if (key !== "report") return date;
  const anchor = new Date(`${date}T12:00:00Z`);
  anchor.setUTCDate(10);
  anchor.setUTCMonth(Math.ceil(anchor.getUTCMonth() / 3) * 3);
  if (anchor.toISOString().slice(0, 10) < date)
    anchor.setUTCMonth(anchor.getUTCMonth() + 3);
  return anchor.toISOString().slice(0, 10);
}
