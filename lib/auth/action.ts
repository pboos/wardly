import "server-only";
import { ActionError } from "@/lib/actions/action-error";
import { getSessionUser } from "@/lib/auth/dal";
import {
  sameIdentity,
  type ActionResult,
  type SessionIdentity,
} from "./action-result";

/** Expected identity prevents stale tabs submitting drafts as a different account.
 * It is not authorization: ownership always comes from the verified session.
 */
export async function authenticatedAction<T>(
  expected: SessionIdentity | null,
  operation: (
    actor: NonNullable<Awaited<ReturnType<typeof getSessionUser>>>,
  ) => Promise<T>,
): Promise<ActionResult<T>> {
  const user = await getSessionUser();
  if (!user) return { ok: false, authError: "unauthenticated" };
  if (!sameIdentity(expected, { userId: user.id, wardId: user.ward_id })) {
    return { ok: false, authError: "session_changed" };
  }
  try {
    return { ok: true, data: await operation(user) };
  } catch (error) {
    if (error instanceof ActionError) return { ok: false, error: error.message };
    throw error;
  }
}
