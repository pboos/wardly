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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Task } from "@/lib/tasks/types";
import { IconDots, IconEdit, IconTrash } from "@tabler/icons-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { deleteTask as deleteTaskAction } from "./actions";
import { useAppMutation } from "@/lib/actions/use-app-mutation";
export function TaskActions({
  task,
  past,
  onEdit,
  onReopen,
}: {
  task: Task;
  past: boolean;
  onEdit: () => void;
  onReopen: () => void;
}) {
  const { execute: deleteTask } = useAppMutation(deleteTaskAction);

  const router = useRouter();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [, start] = useTransition();
  const t = useTranslations("tasks.actions");
  const tCommon = useTranslations("common");

  function handleDelete() {
    start(async () => {
      try {
        await deleteTask(task.id);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : t("deleteFailed"), {
          action: { label: t("reload"), onClick: () => router.refresh() },
        });
      }
    });
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label={t("label")}>
            <IconDots className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => onEdit()}>
            <IconEdit className="size-4" />
            {tCommon("edit")}
          </DropdownMenuItem>
          {past && (
            <DropdownMenuItem onSelect={() => onReopen()}>
              {t("reopen")}
            </DropdownMenuItem>
          )}
          <DropdownMenuItem
            onSelect={() => setConfirmOpen(true)}
            variant="destructive"
          >
            <IconTrash className="size-4" />
            {tCommon("delete")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("deleteTitle")}</DialogTitle>
            <DialogDescription>{t("deleteDescription")}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmOpen(false)}>
              {tCommon("cancel")}
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                setConfirmOpen(false);
                handleDelete();
              }}
            >
              <IconTrash className="size-4" />
              {tCommon("delete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
