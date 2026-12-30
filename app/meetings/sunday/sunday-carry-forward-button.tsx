"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useFormatDate } from "@/components/use-format-date";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { IconPlayerSkipForward } from "@tabler/icons-react";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { SundayMeetingItem } from "@/lib/sunday-meetings/types";
import { carrySundayAgendaItemForward as carrySundayAgendaItemForwardAction } from "./actions";
import { useAppMutation } from "@/lib/actions/use-app-mutation";

export function CarryForwardButton({
  item,
  disabled = false,
}: {
  item: SundayMeetingItem;
  disabled?: boolean;
}) {
  const { execute: carrySundayAgendaItemForward } = useAppMutation(
    carrySundayAgendaItemForwardAction,
  );

  const router = useRouter();
  const t = useTranslations("sundayMeetings.carryForward");
  const tCommon = useTranslations("common");
  const { calendar } = useFormatDate();
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);

  function move() {
    startTransition(async () => {
      try {
        const result = await carrySundayAgendaItemForward(item.id);
        setOpen(false);
        toast.success(t("moved", { date: calendar(result.destinationDate, "short") }));
        router.refresh();
      } catch (error) {
        toast.error(
          error instanceof Error
            ? error.message
            : t("failed"),
        );
      }
    });
  }

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={t("label")}
        title={t("label")}
        disabled={disabled || pending}
        onClick={() => setOpen(true)}
      >
        <IconPlayerSkipForward />
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("title")}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            {t("description")}
          </p>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
            >
              {tCommon("cancel")}
            </Button>
            <Button type="button" disabled={pending} onClick={move}>
              {t("submit")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
