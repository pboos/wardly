"use client";

import { useCallback, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useFormatDate } from "@/components/use-format-date";
import { MemberChoiceLabel } from "@/components/member-choice-label";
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
import type {
  SundayMeetingMemberHistory,
  SundayPersonInput,
} from "@/lib/sunday-meetings/types";
import { sundayPersonChoices } from "./sunday-person-choices";
import { inlineLabel } from "./sunday-item-editors";

export function SundayPersonPickerDialog({
  label,
  initialQuery = "",
  members,
  pending,
  error,
  roleWithHistory,
  onAdd,
  onCancel,
  onCloseAutoFocus,
}: {
  label: string;
  initialQuery?: string;
  members: SundayMeetingMemberHistory[];
  pending: boolean;
  error: string | null;
  roleWithHistory?: "speaker" | "prayer" | null;
  onAdd: (person: SundayPersonInput) => void;
  onCancel: () => void;
  onCloseAutoFocus: (event: Event) => void;
}) {
  const t = useTranslations("sundayMeetings.people");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const { calendar } = useFormatDate();
  const inputRef = useRef<HTMLInputElement>(null);
  const focusInput = useCallback((input: HTMLInputElement | null) => {
    inputRef.current = input;
    input?.focus();
  }, []);
  const [query, setQuery] = useState(initialQuery);
  const [selectedValue, setSelectedValue] = useState("");
  const choices = sundayPersonChoices(members, query);
  const selected =
    choices.find((choice) => choice.value === selectedValue) ?? choices[0];
  const member = selected?.member;
  const history =
    member && roleWithHistory
      ? roleWithHistory === "speaker"
        ? { last: member.lastTalk, next: member.nextTalk }
        : { last: member.lastPrayer, next: member.nextPrayer }
      : null;

  function addSelected() {
    if (selected && !pending) onAdd(selected.person);
  }

  return (
    <DialogContent
      className="max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-lg"
      onOpenAutoFocus={(event) => {
        event.preventDefault();
        inputRef.current?.focus();
      }}
      onCloseAutoFocus={onCloseAutoFocus}
    >
      <DialogHeader>
        <DialogTitle>{t("add", { label: inlineLabel(label, locale) })}</DialogTitle>
        <DialogDescription>{t("description")}</DialogDescription>
      </DialogHeader>
      <form
        className="flex min-w-0 flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          addSelected();
        }}
      >
        <Command
          shouldFilter={false}
          value={selected?.value ?? ""}
          onValueChange={setSelectedValue}
          onKeyDownCapture={(event) => {
            if (event.key === "Enter") {
              // Let IME composition finish without accidentally assigning a person.
              event.preventDefault();
              event.stopPropagation();
              if (!event.nativeEvent.isComposing && event.keyCode !== 229)
                addSelected();
            }
          }}
        >
          <CommandInput
            ref={focusInput}
            autoFocus
            aria-label={t("nameLabel", { label })}
            placeholder={t("placeholder")}
            value={query}
            disabled={pending}
            onValueChange={(value) => {
              setQuery(value);
              setSelectedValue("");
            }}
          />
          <CommandList className="max-h-[min(16rem,40svh)]" aria-label={t("listLabel")}>
            {[
              choices.filter(
                (choice) =>
                  choice.member && !choice.member.exclusionTags?.length,
              ),
              choices.filter(
                (choice) => !!choice.member?.exclusionTags?.length,
              ),
              choices.filter((choice) => !choice.member),
            ].map(
              (group, index) =>
                group.length > 0 && (
                  <CommandGroup
                    key={index}
                    heading={index === 1 ? t("excluded") : undefined}
                  >
                    {group.map((choice) => (
                      <CommandItem
                        key={choice.value}
                        value={choice.value}
                        disabled={pending}
                        onSelect={() => onAdd(choice.person)}
                      >
                        <span className="flex min-w-0 flex-col gap-1 whitespace-normal break-words">
                          <MemberChoiceLabel
                            item={{
                              ...choice,
                              exclusionTags: choice.member?.exclusionTags,
                            }}
                          />
                          {!choice.member && (
                            <span className="text-muted-foreground">
                              {t("enterToAddNonMember")}
                            </span>
                          )}
                        </span>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                ),
            )}
            {!choices.length && (
              <p className="px-3 py-4 text-sm text-muted-foreground">
                {t("empty")}
              </p>
            )}
          </CommandList>
        </Command>
        {history && (
          <p className="text-sm text-muted-foreground">
            {t("history", {
              last: history.last ? calendar(history.last.date, "short") : t("never"),
              next: history.next ? calendar(history.next.date, "short") : t("none"),
            })}
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onCancel}>
            {tCommon("cancel")}
          </Button>
          <Button type="submit" disabled={pending || !selected}>
            {pending ? t("adding") : t("addPerson")}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}
