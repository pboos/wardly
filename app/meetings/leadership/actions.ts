"use server";
import { loadPreviousMeetingNotes } from "@/lib/leadership-meetings/history";
import { revalidatePath } from "next/cache";
import { authenticatedAction } from "@/lib/auth/action";
import type { SessionIdentity } from "@/lib/auth/action-result";
import { executeMeetingCommand } from "@/lib/leadership-meetings/service";
import type { MeetingCommand } from "@/lib/leadership-meetings/types";
import { withTranslatedErrors } from "./translate-error";
import { getServerLocale, getServerTranslator } from "@/lib/i18n/server-translator";
import type { LeadershipTranslate } from "@/lib/leadership-meetings/rule-label";
import { suggestionText } from "@/lib/leadership-meetings/suggestion-text";
import type { SuggestionLocalizer } from "@/lib/leadership-meetings/suggestion-localizer";

/** Suggestions are stored in the adding user's UI language, resolved on the server. */
async function serverSuggestionLocalizer(): Promise<SuggestionLocalizer> {
  const [t, locale] = await Promise.all([
    getServerTranslator("leadershipMeetings"),
    getServerLocale(),
  ]);
  return (suggestion) =>
    suggestionText(suggestion, t as unknown as LeadershipTranslate, locale);
}

export async function changeLeadershipMeeting(
  identity: SessionIdentity | null,
  command: MeetingCommand,
) {
  return authenticatedAction(identity, async (user) => {
    const localizeSuggestion =
      command?.kind === "add-suggestion" || command?.kind === "add-all-suggestions"
        ? await serverSuggestionLocalizer()
        : undefined;
    await withTranslatedErrors(() =>
      executeMeetingCommand(user.ward_id, command, { localizeSuggestion }),
    );
    revalidatePath("/meetings/bishopric");
    revalidatePath("/meetings/ward-council");
    revalidatePath("/tasks");
  });
}

export async function previousLeadershipMeetingNotes(
  identity: SessionIdentity | null,
  input: { itemId: string; cursor: import("@/lib/leadership-meetings/types").HistoryCursor | null },
) {
  return authenticatedAction(identity, async (user) => {
    return withTranslatedErrors(() => loadPreviousMeetingNotes(user.ward_id, input));
  });
}
