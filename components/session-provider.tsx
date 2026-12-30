"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  sameIdentity,
  type AuthFailure,
  type SessionIdentity,
} from "@/lib/auth/action-result";
import { SessionContext } from "@/lib/auth/session-context";
import { SessionRecoveryDialog } from "@/components/session-recovery-dialog";

export function SessionProvider({
  identity,
  children,
}: {
  identity: SessionIdentity | null;
  children: ReactNode;
}) {
  const t = useTranslations("session");
  const [originalIdentity] = useState(identity);
  const [failure, setFailure] = useState<AuthFailure | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const inFlight = useRef(false);

  const onFailure = useCallback((reason: AuthFailure) => {
    if (reason === "forbidden") {
      toast.error(t("forbidden"), { id: "auth-forbidden" });
    } else {
      setMessage(null);
      setFailure(reason);
    }
  }, [t]);
  const session = useMemo(
    () => ({ identity: originalIdentity, onFailure }),
    [originalIdentity, onFailure],
  );

  const checkSession = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setChecking(true);
    setMessage(null);
    try {
      const response = await fetch("/api/auth/session", { cache: "no-store" });
      if (response.status === 401) {
        setFailure("unauthenticated");
        setMessage(t("stillSignedOut"));
        return;
      }
      if (response.status === 403) {
        setMessage(t("accessDenied"));
        return;
      }
      if (!response.ok) throw new Error("Session check failed");
      const current: SessionIdentity | null = await response.json();
      if (!sameIdentity(originalIdentity, current)) {
        setFailure("session_changed");
        return;
      }
      setFailure(null);
      toast.success(t("loggedIn"));
    } catch {
      setMessage(t("checkFailed"));
    } finally {
      inFlight.current = false;
      setChecking(false);
    }
  }, [originalIdentity, t]);

  useEffect(() => {
    if (!failure) return;
    const onFocus = () => {
      void checkSession();
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") onFocus();
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [failure, checkSession]);

  return (
    <SessionContext.Provider value={session}>
      {children}
      <SessionRecoveryDialog
        failure={failure}
        message={message}
        checking={checking}
        checkSession={checkSession}
      />
    </SessionContext.Provider>
  );
}
