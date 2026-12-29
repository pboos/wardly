"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { deleteTag as deleteTagAction } from "./actions";
import { useAppMutation } from "@/lib/actions/use-app-mutation";
import { TagBadge } from "./tag-badge";
import { TagEditor } from "./tag-editor";
import type { MemberTag } from "./tags";

export function TagManager({
  tags,
  disabled = false,
}: {
  tags: MemberTag[];
  disabled?: boolean;
}) {
  const t = useTranslations("members.tagManager");
  const tc = useTranslations("common");
  const { execute: deleteTag } = useAppMutation(deleteTagAction);

  const [editing, setEditing] = useState<MemberTag | "new" | null>(null);
  const [deleting, setDeleting] = useState<MemberTag | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <Dialog
      onOpenChange={() => {
        setEditing(null);
        setDeleting(null);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" disabled={disabled}>
          {t("manage")}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {deleting
              ? t("deleteTitle")
              : editing
                ? editing === "new"
                  ? t("create")
                  : t("editTitle")
                : t("manage")}
          </DialogTitle>
          <DialogDescription>
            {deleting
              ? t("deleteDescription", {
                  name: deleting.name,
                  count: deleting.memberCount,
                })
              : t("description")}
          </DialogDescription>
        </DialogHeader>
        {deleting ? (
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              disabled={pending}
              onClick={() => setDeleting(null)}
            >
              {tc("cancel")}
            </Button>
            <Button
              variant="destructive"
              disabled={pending}
              onClick={() =>
                startTransition(async () => {
                  try {
                    await deleteTag(deleting.id);
                    setDeleting(null);
                    toast.success(t("deleted"));
                  } catch {
                    toast.error(t("deleteFailed"));
                  }
                })
              }
            >
              {pending ? t("deleting") : t("delete")}
            </Button>
          </div>
        ) : editing ? (
          <TagEditor
            key={editing === "new" ? "new" : editing.id}
            tag={editing === "new" ? undefined : editing}
            onDone={() => setEditing(null)}
          />
        ) : (
          <div className="flex flex-col gap-3">
            <Button onClick={() => setEditing("new")}>{t("create")}</Button>
            {!tags.length && (
              <p className="text-sm text-muted-foreground">{t("empty")}</p>
            )}
            {tags.map((tag) => (
              <div
                key={tag.id}
                className="flex flex-wrap items-center justify-between gap-2 border-b pb-3"
              >
                <div className="flex min-w-0 flex-col gap-1">
                  <TagBadge tag={tag} />
                  <span className="text-xs text-muted-foreground">
                    {t("memberCount", { count: tag.memberCount })}
                    {tag.isDefaultExcluded && ` · ${t("excludedByDefault")}`}
                  </span>
                </div>
                <div className="flex gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={t("editLabel", { name: tag.name })}
                    onClick={() => setEditing(tag)}
                  >
                    {tc("edit")}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={t("deleteLabel", { name: tag.name })}
                    onClick={() => setDeleting(tag)}
                  >
                    {tc("delete")}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
