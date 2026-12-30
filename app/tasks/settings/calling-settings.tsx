"use client";

import { useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Field, FieldContent, FieldDescription, FieldLabel, FieldLegend, FieldSet, FieldTitle } from "@/components/ui/field";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useAppMutation } from "@/lib/actions/use-app-mutation";
import type { AaronicSustaining } from "@/lib/tasks/calling-details";
import { updateAaronicSustaining } from "./actions";

const choices = ["quorum", "ward"] as const;

export function CallingSettings({ setting }: { setting: AaronicSustaining }) {
  const { execute } = useAppMutation(updateAaronicSustaining);
  const [pending, start] = useTransition();
  const t = useTranslations("tasks.settings.calling");

  function change(value: string) {
    if (pending || value === setting || (value !== "quorum" && value !== "ward")) return;
    start(async () => {
      try {
        await execute(value);
        toast.success(t("updated"));
      } catch (error) {
        toast.error(error instanceof Error ? error.message : t("saveFailed"));
      }
    });
  }

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-medium">{t("title")}</h2>
      <FieldSet className="min-w-0">
        <FieldLegend id="aaronic-sustaining" variant="label">{t("legend")}</FieldLegend>
        <RadioGroup
          aria-labelledby="aaronic-sustaining"
          value={setting}
          onValueChange={change}
          disabled={pending}
          className="sm:grid-cols-2"
        >
          {choices.map((value) => (
            <FieldLabel key={value} htmlFor={`sustain-${value}`}>
              <Field orientation="horizontal">
                <RadioGroupItem value={value} id={`sustain-${value}`} />
                <FieldContent>
                  <FieldTitle>{t(`choices.${value}.title`)}</FieldTitle>
                  <FieldDescription>{t(`choices.${value}.description`)}</FieldDescription>
                </FieldContent>
              </Field>
            </FieldLabel>
          ))}
        </RadioGroup>
        <FieldDescription>
          {t("note")}
        </FieldDescription>
      </FieldSet>
    </section>
  );
}
