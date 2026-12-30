import { leadershipError } from "./error-messages";
import { createSuggestedAgenda } from "./suggestion-batch";
import { randomUUID } from "node:crypto";
import { addAgenda, requestUuid } from "./item-service";
import { meetingForWard, type Db } from "./store";
import { restoreAgenda } from "./removal";
import { suggestionState } from "./suggestion-state";
import { orderSuggestions } from "./suggestion-order";
import {
  canonicalSuggestionKey,
  suggestionAnchor,
  suggestionsForKind,
  type Suggestion,
} from "./suggestions";
import {
  englishSuggestionText,
  type SuggestionLocalizer,
} from "./suggestion-localizer";

/** `localize` decides the stored title and instructions; added items are user content afterwards. */
export async function addSuggestions(
  db: Db,
  wardId: string,
  meetingId: string,
  requestId: string,
  selection: { kind: "one"; key: string } | { kind: "all" },
  localize: SuggestionLocalizer = englishSuggestionText,
) {
  const meeting = await meetingForWard(db, wardId, meetingId, false);
  const id = requestUuid(requestId);
  const fingerprint = JSON.stringify(selection);
  const receipt = await db.meeting_suggestion_receipt.findUnique({
    where: { id },
  });
  if (receipt) {
    if (
      receipt.meeting_id !== meeting.id ||
      receipt.fingerprint !== fingerprint
    )
      throw leadershipError("requestIdReused");
    return;
  }
  await meetingForWard(db, wardId, meeting.id);
  const kind = meeting.series.kind;
  if (kind !== "bishopric" && kind !== "ward_council")
    throw leadershipError("unknownMeetingType");
  const catalog = suggestionsForKind(kind);
  const suggestions =
    selection.kind === "all"
      ? catalog
      : catalog.filter((s) => s.key === canonicalSuggestionKey(selection.key));
  if (!suggestions.length)
    throw leadershipError("suggestionUnavailable");
  await db.meeting_suggestion_receipt.create({
    data: { id, meeting_id: meeting.id, fingerprint },
  });
  const active = await suggestionState(db, meeting.series_id, meeting.id);
  const additions: Suggestion[] = [];
  for (const suggestion of suggestions) {
    const state = active.filter((s) => s.key === suggestion.key);
    const removed = [
      ...new Set(
        state.flatMap((s) => (s.restoreItemId ? [s.restoreItemId] : [])),
      ),
    ];
    for (const itemId of selection.kind === "all"
      ? removed
      : removed.slice(0, 1))
      await restoreAgenda(db, wardId, itemId);
    if (selection.kind === "one" && removed.length) continue;
    const recurring = new Set(
      state
        .filter((s) => s.recurrence.kind !== "once")
        .map((s) => s.templateId),
    );
    let count = state.length ? 0 : 1;
    if (suggestion.repeatable)
      count = selection.kind === "one" ? 1 : Math.max(0, 2 - recurring.size);
    for (let index = 0; index < count; index++) {
      if (selection.kind === "all") {
        additions.push(suggestion);
        continue;
      }
      const text = localize(suggestion);
      await addAgenda(
        db,
        wardId,
        meeting.id,
        {
          title: text.title,
          instructions: text.instructions,
          durationMinutes: suggestion.duration,
          anchorDate: suggestionAnchor(suggestion.key, meeting.date),
          recurrence: suggestion.recurrence,
          suggestionKey: suggestion.key,
        },
        randomUUID(),
      );
    }
  }
  if (selection.kind === "all") {
    const closingPrayer = additions.findLastIndex(
      (suggestion) => suggestion.key === "prayer",
    );
    if (closingPrayer >= 0) additions.push(...additions.splice(closingPrayer, 1));
    await createSuggestedAgenda(db, meeting, additions, localize);
    await orderSuggestions(db, meeting);
  }
}
