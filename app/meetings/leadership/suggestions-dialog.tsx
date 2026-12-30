"use client";
import { useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { CircleHelp, LoaderCircle, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { suggestionsForKind } from "@/lib/leadership-meetings/suggestions";
import type { LeadershipTranslate } from "@/lib/leadership-meetings/rule-label";
import { suggestionText } from "@/lib/leadership-meetings/suggestion-text";
import type { LeadershipData } from "@/lib/leadership-meetings/loaders";
import type { MeetingKind } from "@/lib/leadership-meetings/types";
import { MarkdownInstructions } from "./markdown-instructions";
import { useRuleLabel } from "./use-rule-label";
export function SuggestionsDialog({
  kind,
  activeSuggestions,
  pending,
  onAdd,
  onClose,
}: {
  kind: MeetingKind;
  activeSuggestions: LeadershipData["activeSuggestions"];
  pending: boolean;
  onAdd: (key?: string) => Promise<boolean>;
  onClose: () => void;
}) {
  const t = useTranslations("leadershipMeetings");
  const locale = useLocale();
  const ruleLabel = useRuleLabel();
  const catalog = suggestionsForKind(kind);
  const rows = catalog.map((suggestion) => ({
    rowKey: suggestion.key,
    suggestion,
  }));
  const prayer = catalog.find((suggestion) => suggestion.key === "prayer");
  if (prayer) rows.push({ rowKey: "final-prayer", suggestion: prayer });
  const [operation, setOperation] = useState<"all" | "one" | null>(null);
  const submitting = useRef(false);
  const busy = operation !== null;
  const [status, setStatus] = useState("");
  async function add(key?: string) {
    if (submitting.current || pending) return;
    submitting.current = true;
    setOperation(key ? "one" : "all");
    setStatus(t("suggestions.adding"));
    try {
      const saved = await onAdd(key);
      setStatus(
        saved
          ? key
            ? t("suggestions.itemAdded")
            : t("suggestions.agendaAdded")
          : t("suggestions.addFailed"),
      );
      if (saved && !key) onClose();
    } catch {
      setStatus(t("suggestions.addFailed"));
    } finally {
      submitting.current = false;
      setOperation(null);
    }
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy && !pending) onClose();
      }}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{t("suggestions.title")}</DialogTitle>
          <DialogDescription>
            {t("suggestions.description")}
          </DialogDescription>
        </DialogHeader>
        <Button
          variant="outline"
          disabled={busy || pending}
          aria-busy={operation === "all"}
          onClick={() => void add()}
        >
          {operation === "all" && (
            <LoaderCircle className="animate-spin" data-icon="inline-start" />
          )}
          {t("suggestions.addAll")}
        </Button>
        <div className="flex flex-col gap-1">
          {rows.map(({ rowKey, suggestion }) => {
            const matches = activeSuggestions.filter(
              (item) => item.key === suggestion.key,
            );
            const active =
              matches.find((item) => item.restoreItemId) ?? matches[0];
            const disabled =
              !suggestion.repeatable && !!active && !active.restoreItemId;
            const text = suggestionText(
              suggestion,
              t as unknown as LeadershipTranslate,
              locale,
            );
            return (
              <div
                key={rowKey}
                className="flex items-center gap-2 border-b py-2"
              >
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="text-sm font-medium">
                    {text.title}
                  </span>
                  <div className="flex gap-2 text-xs text-muted-foreground">
                    <span className="w-12 shrink-0 tabular-nums">
                      {t("minutes", { minutes: suggestion.duration })}
                    </span>
                    <span>{ruleLabel(suggestion.recurrence)}</span>
                  </div>
                </div>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label={t("suggestions.about", { title: text.title })}
                    >
                      <CircleHelp />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="max-h-[65dvh] w-80 max-w-[calc(100vw-2rem)] overflow-y-auto">
                    <div className="flex flex-col gap-3">
                      <h3 className="font-medium">{text.title}</h3>
                      <MarkdownInstructions>
                        {text.instructions}
                      </MarkdownInstructions>
                      <p className="text-sm text-muted-foreground">
                        {t("minutes", { minutes: suggestion.duration })}
                      </p>
                      {active && (
                        <p className="text-sm text-muted-foreground">
                          {t("suggestions.activeItem", {
                            title: active.title,
                            rule: ruleLabel(active.recurrence),
                          })}{" "}
                          {active.restoreItemId
                            ? t("suggestions.restoreHint")
                            : t("suggestions.editHint")}
                        </p>
                      )}
                      {disabled && (
                        <p className="text-sm text-muted-foreground">
                          {t("suggestions.alreadyScheduledHint")}
                        </p>
                      )}
                    </div>
                  </PopoverContent>
                </Popover>
                <Button
                  size="icon-sm"
                  variant="outline"
                  aria-label={t("suggestions.add", { title: text.title })}
                  title={
                    active?.restoreItemId
                      ? t("suggestions.restore")
                      : disabled
                        ? t("suggestions.alreadyScheduled")
                        : t("suggestions.addItem")
                  }
                  disabled={busy || pending || disabled}
                  onClick={() => void add(suggestion.key)}
                >
                  <Plus />
                </Button>
              </div>
            );
          })}
        </div>
        <p role="status" className="text-sm text-muted-foreground">
          {status}
        </p>
      </DialogContent>
    </Dialog>
  );
}
