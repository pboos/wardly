"use client";
import { useCallback, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useFormatDate } from "@/components/use-format-date";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { hymnChoices } from "@/lib/sunday-meetings/hymns";
import { useSundayHymns } from "./sunday-hymn-provider";
import type { SundayHymnSlotInput } from "./sunday-hymn-picker";

export function SundayHymnPickerDialog({
  selectOnOpen = true,
  initialNumber,
  initialText,
  allowMusicalNumber,
  canClear,
  pending,
  error,
  onSave,
  onCancel,
  onCloseAutoFocus,
}: {
  selectOnOpen?: boolean;
  initialNumber?: number;
  initialText?: string;
  allowMusicalNumber: boolean;
  canClear: boolean;
  pending: boolean;
  error: string | null;
  onSave: (input: SundayHymnSlotInput) => void;
  onCancel: () => void;
  onCloseAutoFocus?: (event: Event) => void;
}) {
  const { hymns, lastSung } = useSundayHymns();
  const t = useTranslations("sundayMeetings.hymns");
  const tCommon = useTranslations("common");
  const { calendar } = useFormatDate();
  const inputRef = useRef<HTMLInputElement>(null);
  const focusInput = useCallback(
    (input: HTMLInputElement | null) => {
      inputRef.current = input;
      input?.focus();
      if (selectOnOpen) input?.select();
    },
    [selectOnOpen],
  );
  const [query, setQuery] = useState(
    initialText ?? initialNumber?.toString() ?? "",
  );
  const [selectedValue, setSelectedValue] = useState("");
  const choices = hymnChoices(hymns, query);
  const musical = Boolean(query.trim()) && allowMusicalNumber;
  // Hymn-only fields still allow numbers missing from the catalog.
  const number = /^\d+$/.test(query.trim()) ? Number(query.trim()) : 0;
  const manual =
    !allowMusicalNumber &&
    number >= 1 &&
    number <= 9999 &&
    !choices.some((hymn) => hymn.number === number);
  const values = [
    ...(manual ? [String(number)] : []),
    ...choices.map((hymn) => String(hymn.number)),
    ...(musical ? ["musical"] : []),
  ];
  const selected = values.includes(selectedValue) ? selectedValue : values[0];
  const lastSungDate = selected ? lastSung[Number(selected)] : undefined;
  function save(value = selected) {
    if (!value || pending) return;
    onSave(
      value === "musical"
        ? {
            type: "musical_number",
            metadata: null,
            content: query.trim(),
            person: null,
          }
        : {
            type: "hymn",
            metadata: { hymnNumber: Number(value) },
            content: null,
            person: null,
          },
    );
  }
  return (
    <DialogContent
      className="max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-lg"
      onCloseAutoFocus={onCloseAutoFocus}
      onOpenAutoFocus={(event) => {
        event.preventDefault();
        inputRef.current?.focus();
        if (selectOnOpen) inputRef.current?.select();
      }}
    >
      <DialogHeader>
        <DialogTitle>{t("selectHymn")}</DialogTitle>
        <DialogDescription>
          {allowMusicalNumber ? t("descriptionWithMusical") : t("description")}
        </DialogDescription>
      </DialogHeader>
      <form
        className="flex min-w-0 flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        <Command
          shouldFilter={false}
          value={selected ?? ""}
          onValueChange={setSelectedValue}
          onKeyDownCapture={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              event.stopPropagation();
              if (!event.nativeEvent.isComposing && event.keyCode !== 229)
                save();
            }
          }}
        >
          <CommandInput
            ref={focusInput}
            aria-label={
              allowMusicalNumber
                ? t("inputLabelWithMusical")
                : t("inputLabel")
            }
            placeholder={
              allowMusicalNumber
                ? t("placeholderWithMusical")
                : t("placeholder")
            }
            value={query}
            disabled={pending}
            onValueChange={(value) => {
              setQuery(value);
              setSelectedValue("");
            }}
          />
          <CommandList className="max-h-[min(16rem,40svh)]" aria-label={t("listLabel")}>
            <CommandGroup>
              {manual && (
                <CommandItem
                  value={String(number)}
                  disabled={pending}
                  onSelect={() => save(String(number))}
                >
                  {t("titleUnavailable", { number: String(number) })}
                </CommandItem>
              )}
              {choices.map((hymn) => (
                <CommandItem
                  key={hymn.number}
                  value={String(hymn.number)}
                  disabled={pending}
                  onSelect={() => save(String(hymn.number))}
                >
                  <span className="whitespace-normal break-words">
                    {hymn.number} · {hymn.title}
                  </span>
                </CommandItem>
              ))}
              {musical && (
                <CommandItem
                  value="musical"
                  disabled={pending}
                  onSelect={() => save("musical")}
                >
                  <span className="flex min-w-0 flex-col gap-1 whitespace-normal break-words">
                    <span>{query.trim()}</span>
                    <span className="text-muted-foreground">
                      {t("enterToAddMusical")}
                    </span>
                  </span>
                </CommandItem>
              )}
            </CommandGroup>
            {!values.length && (
              <p className="px-3 py-4 text-sm text-muted-foreground">
                {allowMusicalNumber
                  ? t("emptyWithMusical")
                  : t("empty")}
              </p>
            )}
          </CommandList>
        </Command>
        {selected && selected !== "musical" && (
          <p aria-live="polite" className="text-sm text-muted-foreground">
            {lastSungDate
              ? t("lastSung", { date: calendar(lastSungDate, "short") })
              : t("neverSung")}
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <DialogFooter>
          {canClear && (
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() =>
                onSave({
                  type: "hymn",
                  metadata: null,
                  content: null,
                  person: null,
                })
              }
            >
              {t("clear")}
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={onCancel}
          >
            {tCommon("cancel")}
          </Button>
          <Button type="submit" disabled={pending || !selected}>
            {pending
              ? t("saving")
              : selected === "musical"
                ? t("addMusicalNumber")
                : t("selectHymn")}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}
