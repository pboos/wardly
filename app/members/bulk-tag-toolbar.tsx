"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { TagOptions } from "./tag-options";
import type { MemberTag } from "./tags";

export function BulkTagToolbar({
  count,
  tags,
  pending,
  onClear,
  onApply,
}: {
  count: number;
  tags: MemberTag[];
  pending: boolean;
  onClear: () => void;
  onApply: (tagIds: string[], operation: "add" | "remove") => void;
}) {
  const t = useTranslations("members.bulk");
  const tc = useTranslations("common");
  const [mode, setMode] = useState<"add" | "remove" | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const chosen = selected.filter((id) => tags.some((tag) => tag.id === id));
  return (
    <>
      <div
        role="region"
        aria-label={t("region")}
        className="flex flex-wrap items-center gap-2 rounded-md border bg-muted p-3"
      >
        <span className="text-sm font-medium" aria-live="polite">
          {t("selected", { count })}
        </span>
        <Button
          size="sm"
          variant="outline"
          disabled={pending || !tags.length}
          onClick={() => {
            setSelected([]);
            setMode("add");
          }}
        >
          {t("add")}
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={pending || !tags.length}
          onClick={() => {
            setSelected([]);
            setMode("remove");
          }}
        >
          {t("remove")}
        </Button>
        <Button size="sm" variant="ghost" disabled={pending} onClick={onClear}>
          {t("clear")}
        </Button>
        {!tags.length && (
          <span className="text-sm text-muted-foreground">{t("noTags")}</span>
        )}
      </div>
      <Dialog
        open={mode !== null}
        onOpenChange={(open) => {
          if (!open && !pending) setMode(null);
        }}
      >
        <DialogContent
          className="max-h-[85dvh] overflow-y-auto"
          showCloseButton={!pending}
        >
          <DialogHeader>
            <DialogTitle>{mode === "add" ? t("add") : t("remove")}</DialogTitle>
            <DialogDescription>
              {t(mode === "add" ? "addDescription" : "removeDescription", {
                count,
              })}
            </DialogDescription>
          </DialogHeader>
          <TagOptions
            label={t("choose")}
            tags={tags}
            selected={chosen}
            disabled={pending}
            onChange={(id, checked) =>
              setSelected((ids) =>
                checked ? [...ids, id] : ids.filter((value) => value !== id),
              )
            }
          />
          {chosen.length > 50 && (
            <p role="alert" className="text-sm text-destructive">
              {t("tooMany")}
            </p>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              disabled={pending}
              onClick={() => setMode(null)}
            >
              {tc("cancel")}
            </Button>
            <Button
              disabled={pending || !chosen.length || chosen.length > 50}
              onClick={() => mode && onApply(chosen, mode)}
            >
              {pending ? t("applying") : t("apply", { count })}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
