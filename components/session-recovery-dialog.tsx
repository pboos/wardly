"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useTranslations } from "next-intl";
import type { AuthFailure } from "@/lib/auth/action-result";

export function SessionRecoveryDialog({
  failure,
  message,
  checking,
  checkSession,
}: {
  failure: AuthFailure | null;
  message: string | null;
  checking: boolean;
  checkSession: () => Promise<void>;
}) {
  const t = useTranslations("session");
  const changed = failure === "session_changed";
  return (
    <Dialog open={failure !== null}>
      <DialogContent
        className="max-w-[calc(100vw_-_2rem)]"
        showCloseButton={false}
        onEscapeKeyDown={(event) => event.preventDefault()}
        onInteractOutside={(event) => event.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>
            {changed ? t("changedTitle") : t("expiredTitle")}
          </DialogTitle>
          <DialogDescription>
            {changed ? t("changedDescription") : t("expiredDescription")}
          </DialogDescription>
        </DialogHeader>
        {message && (
          <p role="status" className="text-sm text-muted-foreground">
            {message}
          </p>
        )}
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => void checkSession()}
            disabled={checking}
          >
            {checking ? t("checking") : t("checkLogin")}
          </Button>
          {changed ? (
            <form action="/logout" method="post" target="_blank">
              <Button type="submit" className="w-full">
                {t("switchAccount")}
              </Button>
            </form>
          ) : (
            <Button asChild>
              <a
                href="/login?redirect=%2Fauth%2Fcomplete"
                target="_blank"
                rel="noopener noreferrer"
              >
                {t("logInNewTab")}
              </a>
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
