"use client";
import { useTranslations } from "next-intl";
import {
  IconChevronDown,
  IconChevronUp,
  IconDots,
  IconTrash,
  IconPlayerSkipForward,
} from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  isCarryForwardEligible,
  type SundayMeetingItem,
} from "@/lib/sunday-meetings/types";
import { CarryForwardButton } from "./sunday-carry-forward-button";
import {
  AGENDA_SECTIONS,
  type SundayAgendaMove,
} from "@/lib/sunday-meetings/agenda";
import {
  carrySundayAgendaItemForward as carrySundayAgendaItemForwardAction,
  deleteSundayAgendaItem as deleteSundayAgendaItemAction,
  markSundayTaskWelcomed as markSundayTaskWelcomedAction,
  moveSundayAgendaItem as moveSundayAgendaItemAction,
} from "./actions";
import { useAppMutation } from "@/lib/actions/use-app-mutation";
import type { SundayMutationRunner } from "./use-sunday-mutation";

export function SundayItemActions({
  item,
  moveUp,
  moveDown,
  showSupportText,
  pending,
  run,
}: {
  item: SundayMeetingItem;
  moveUp: SundayAgendaMove | null;
  moveDown: SundayAgendaMove | null;
  showSupportText: boolean;
  pending: boolean;
  run: SundayMutationRunner;
}) {
  const { execute: deleteSundayAgendaItem } = useAppMutation(
    deleteSundayAgendaItemAction,
  );
  const { execute: moveSundayAgendaItem } = useAppMutation(
    moveSundayAgendaItemAction,
  );

  const { execute: carrySundayAgendaItemForward } = useAppMutation(
    carrySundayAgendaItemForwardAction,
  );
  const { execute: markSundayTaskWelcomed } = useAppMutation(markSundayTaskWelcomedAction);
  const t = useTranslations("sundayMeetings");
  if (item.metadata?.welcomed) return null;

  function move(input: SundayAgendaMove) {
    run(
      () => moveSundayAgendaItem(item.id, input),
      t("itemActions.reorderFailed"),
    );
  }
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-0.5">
      {item.task && (
        <>
          {item.type === "member_welcome" && item.task.type === "member_welcome" && item.task.state === "welcome" && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={pending}
              onClick={() => run(
                () => markSundayTaskWelcomed(item.id, item.sundayMeetingId),
                t("itemActions.recordWelcomeFailed"),
              )}
            >
              {t("itemActions.markWelcomed")}
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={t("itemActions.removeTask")}
            title={t("itemActions.removeTask")}
            disabled={pending}
            onClick={() =>
              run(
                () => deleteSundayAgendaItem(item.id),
                t("itemActions.removeTaskFailed"),
              )
            }
          >
            <IconTrash />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={t("itemActions.moveTaskNext")}
            title={t("itemActions.moveTaskNextTitle")}
            disabled={pending}
            onClick={() =>
              run(async () => {
                await carrySundayAgendaItemForward(item.id);
              }, t("itemActions.moveTaskFailed"))
            }
          >
            <IconPlayerSkipForward />
          </Button>
        </>
      )}
      {!item.task && isCarryForwardEligible(item.type) && (
        <CarryForwardButton item={item} disabled={pending} />
      )}
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={t("itemActions.moveEarlier")}
        disabled={pending || !moveUp}
        onClick={() => moveUp && move(moveUp)}
      >
        <IconChevronUp />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={t("itemActions.moveLater")}
        disabled={pending || !moveDown}
        onClick={() => moveDown && move(moveDown)}
      >
        <IconChevronDown />
      </Button>
      {!item.slot && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              disabled={pending}
              aria-label={t("itemActions.more")}
            >
              <IconDots />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuLabel>{t("itemActions.moveToSection")}</DropdownMenuLabel>
            <DropdownMenuGroup>
              {AGENDA_SECTIONS.filter(
                (section) => section !== item.section,
              ).map((section) => (
                <DropdownMenuItem
                  key={section}
                  disabled={pending}
                  onSelect={() => move({ section, showSupportText })}
                >
                  {t(`sections.${section}`)}
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem
                variant="destructive"
                disabled={pending}
                onSelect={() =>
                  run(
                    () => deleteSundayAgendaItem(item.id),
                    t("itemActions.deleteFailed"),
                  )
                }
              >
                <IconTrash /> {t("itemActions.delete")}
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  );
}
