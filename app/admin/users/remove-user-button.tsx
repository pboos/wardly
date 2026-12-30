"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { IconTrash } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogClose,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { removeUser as removeUserAction, type WardUser } from "./actions";
import { useAppMutation } from "@/lib/actions/use-app-mutation";

export function RemoveUserButton({
  user,
  users,
  currentUserId,
}: {
  user: WardUser;
  users: WardUser[];
  currentUserId: string;
}) {
  const { execute: removeUser } = useAppMutation(removeUserAction);
  const t = useTranslations("admin.users");
  const tCommon = useTranslations("common");

  const [open, setOpen] = useState(false);
  const [reassignTo, setReassignTo] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const candidates = users.filter((u) => u.id !== user.id);

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (!next) {
      setReassignTo("");
      setError(null);
    }
  }

  function handleConfirm(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!reassignTo) {
      setError(t("reassignRequired"));
      return;
    }
    startTransition(async () => {
      try {
        const result = await removeUser(user.id, reassignTo);
        if (!result.ok) {
          setError(result.error);
          return;
        }
        toast.success(t("removed", { name: user.name }));
        handleOpenChange(false);
        router.refresh();
      } catch (error) {
        setError(error instanceof Error ? error.message : t("saveError"));
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t("removeLabel", { name: user.name })}
          disabled={user.id === currentUserId}
        >
          <IconTrash className="text-destructive" />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("removeTitle", { name: user.name })}</DialogTitle>
          <DialogDescription>{t("removeDescription")}</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleConfirm} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="reassign-to">{t("reassignTo")}</Label>
            <Select value={reassignTo} onValueChange={setReassignTo}>
              <SelectTrigger id="reassign-to" className="w-full">
                <SelectValue placeholder={t("selectUser")} />
              </SelectTrigger>
              <SelectContent>
                {candidates.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name} — {c.email}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline" disabled={isPending}>
                {tCommon("cancel")}
              </Button>
            </DialogClose>
            <Button type="submit" variant="destructive" disabled={isPending}>
              {isPending ? t("removing") : t("remove")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
