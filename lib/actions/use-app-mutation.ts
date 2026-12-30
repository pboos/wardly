"use client";

import { useCallback, useState } from "react";
import { useTranslations } from "next-intl";
import { useSessionRecovery } from "@/lib/auth/session-context";
import type { AuthFailure } from "@/lib/auth/action-result";
import { AuthActionError, executeAction, type AppAction } from "./execute-action";

const AUTH_ERROR_KEYS: Record<AuthFailure, string> = {
  forbidden: "forbidden",
  session_changed: "sessionChangedError",
  unauthenticated: "expiredError",
};

/** Bind a protected action to this React tree's session; no global client state. */
export function useAppMutation<Args extends unknown[], T>(
  action: AppAction<Args, T>,
) {
  const session = useSessionRecovery();
  const t = useTranslations("session");
  const [pendingCount, setPendingCount] = useState(0);
  const execute = useCallback(
    async (...args: Args): Promise<T> => {
      setPendingCount((count) => count + 1);
      try {
        return await executeAction(action, session, ...args);
      } catch (error) {
        // Callers show `error.message` in toasts, so give it the UI language.
        if (error instanceof AuthActionError) {
          error.message = t(AUTH_ERROR_KEYS[error.reason]);
        }
        throw error;
      } finally {
        setPendingCount((count) => count - 1);
      }
    },
    [action, session, t],
  );
  return { execute, isPending: pendingCount > 0 };
}
