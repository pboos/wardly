import "server-only";
import { ActionError } from "@/lib/actions/action-error";
import { getServerTranslator } from "@/lib/i18n/server-translator";
import { LeadershipError } from "@/lib/leadership-meetings/error";

function isPrismaNotFound(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { code?: unknown }).code === "P2025"
  );
}

/** Runs a leadership operation and rethrows expected failures in the user's UI language. */
export async function withTranslatedErrors<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    if (error instanceof LeadershipError) {
      const t = await getServerTranslator("leadershipMeetings.errors");
      throw new ActionError(t(error.key, error.values));
    }
    if (isPrismaNotFound(error)) {
      const t = await getServerTranslator("leadershipMeetings.errors");
      throw new ActionError(t("notFound"));
    }
    throw error;
  }
}
