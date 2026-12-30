"use client";

import { useTransition } from "react";
import { IconStar, IconStarFilled } from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAppMutation } from "@/lib/actions/use-app-mutation";
import { setTaskStarred } from "./star-actions";

export function TaskStarButton({
  taskId,
  taskName,
  starred,
  className,
}: {
  className?: string;
  taskId: string;
  taskName: string;
  starred: boolean;
}) {
  const { execute, isPending } = useAppMutation(setTaskStarred);
  const [isRefreshing, startTransition] = useTransition();
  const t = useTranslations("tasks.row");
  const label = starred ? t("unstar") : t("star");
  const Icon = starred ? IconStarFilled : IconStar;

  return (
    <Button
      className={className}
      type="button"
      variant="ghost"
      size="icon-sm"
      aria-label={t("starName", { name: taskName })}
      title={label}
      aria-pressed={starred}
      disabled={isPending || isRefreshing}
      onClick={(event) => {
        event.stopPropagation();
        startTransition(async () => {
          try {
            await execute(taskId, !starred);
          } catch (error) {
            toast.error(
              error instanceof Error ? error.message : t("starFailed"),
            );
          }
        });
      }}
    >
      <Icon aria-hidden="true" data-icon="inline-start" />
    </Button>
  );
}
