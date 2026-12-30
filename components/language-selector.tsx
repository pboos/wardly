"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { setLanguage } from "@/app/profile/actions";
import { FlagIcon } from "@/components/flag-icon";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { UI_LANGUAGES } from "@/lib/i18n/locales";
import { cn } from "@/lib/utils";

export function LanguageSelector({ className }: { className?: string }) {
  const locale = useLocale();
  const t = useTranslations("languageSelector");
  const tCommon = useTranslations("common");
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const current =
    UI_LANGUAGES.find((language) => language.locale === locale) ??
    UI_LANGUAGES[0];

  function select(next: string) {
    if (isPending || next === current.locale) return;
    startTransition(async () => {
      try {
        // eslint-disable-next-line app-actions/protected-action -- public action; works signed out, not an authenticated action
        const result = await setLanguage(next);
        if (result.ok) router.refresh();
        else toast.error(tCommon("error"));
      } catch {
        toast.error(tCommon("error"));
      }
    });
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className={cn(
            "min-h-11 gap-1.5 px-2 aria-disabled:opacity-50",
            className,
          )}
          aria-disabled={isPending || undefined}
          aria-label={t("label", {
            code: current.locale.toUpperCase(),
            language: current.label,
          })}
        >
          <FlagIcon flag={current.flag} />
          <span className="text-xs font-semibold">
            {current.locale.toUpperCase()}
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuLabel>{t("menuLabel")}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuRadioGroup value={current.locale} onValueChange={select}>
          {UI_LANGUAGES.map((language) => (
            <DropdownMenuRadioItem
              key={language.locale}
              value={language.locale}
              className="min-h-11 gap-2.5"
            >
              <FlagIcon flag={language.flag} />
              <span className="w-6 text-xs font-semibold text-muted-foreground">
                {language.locale.toUpperCase()}
              </span>
              <span lang={language.locale}>{language.label}</span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
