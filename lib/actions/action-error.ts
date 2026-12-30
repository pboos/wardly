/**
 * Expected failure whose message is already in the user's language and safe to show.
 * `authenticatedAction` returns it as `{ ok: false, error }` because Next.js redacts
 * messages of errors thrown from server actions in production; `executeAction`
 * rethrows it on the client so callers keep their catch/toast flow.
 */
export class ActionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ActionError";
  }
}
