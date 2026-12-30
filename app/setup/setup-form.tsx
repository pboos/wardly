"use client";

import { startTransition, useActionState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { hymnLanguages } from "@/lib/hymns/locales";
import { setupInitialWard, type SetupState } from "./actions";
import { MeetingFields } from "./meeting-fields";

const initialState: SetupState = { error: null };

export function SetupForm({
  requireToken,
  timeZones,
}: {
  requireToken: boolean;
  timeZones: string[];
}) {
  const t = useTranslations("setup");
  const [state, dispatch, pending] = useActionState(setupInitialWard, initialState);

  // Dispatch manually: a form action would reset the fields when an error comes back.
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => dispatch(data));
  }

  return (
    <form onSubmit={submit} className="w-full">
      <FieldGroup>
        {requireToken && (
          <Field>
            <FieldLabel htmlFor="setupToken">{t("setupToken")}</FieldLabel>
            <Input
              id="setupToken"
              name="setupToken"
              type="password"
              required
              autoComplete="off"
            />
          </Field>
        )}
        <Field>
          <FieldLabel htmlFor="wardName">{t("wardName")}</FieldLabel>
          <Input
            id="wardName"
            name="wardName"
            type="text"
            required
            placeholder={t("wardNamePlaceholder")}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="contentLocale">{t("wardLanguage")}</FieldLabel>
          <Select name="contentLocale" defaultValue="en" required>
            <SelectTrigger id="contentLocale" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {hymnLanguages.map(({ locale, label }) => (
                  <SelectItem key={locale} value={locale}>
                    {label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>
        <MeetingFields timeZones={timeZones} />
        <Field>
          <FieldLabel htmlFor="userName">{t("userName")}</FieldLabel>
          <Input
            id="userName"
            name="userName"
            type="text"
            required
            placeholder={t("userNamePlaceholder")}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="userEmail">{t("userEmail")}</FieldLabel>
          <Input
            id="userEmail"
            name="userEmail"
            type="email"
            required
            autoComplete="email"
            placeholder="you@example.com"
          />
        </Field>
        {state.error && <FieldError>{state.error}</FieldError>}
        <Button type="submit" className="w-full" disabled={pending}>
          {t("submit")}
        </Button>
      </FieldGroup>
    </form>
  );
}
