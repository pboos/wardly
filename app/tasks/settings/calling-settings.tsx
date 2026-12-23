"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Field, FieldContent, FieldDescription, FieldLabel, FieldLegend, FieldSet, FieldTitle } from "@/components/ui/field";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useAppMutation } from "@/lib/actions/use-app-mutation";
import type { AaronicSustaining } from "@/lib/tasks/calling-details";
import { updateAaronicSustaining } from "./actions";

const choices = [
  {
    value: "quorum",
    title: "In the respective quorum (default)",
    description: "Announce the calling later in sacrament meeting.",
  },
  {
    value: "ward",
    title: "In sacrament meeting",
    description: "Sustain with the ward or branch. Skip the separate announcement.",
  },
] as const;

export function CallingSettings({ setting }: { setting: AaronicSustaining }) {
  const { execute } = useAppMutation(updateAaronicSustaining);
  const [pending, start] = useTransition();

  function change(value: string) {
    if (pending || value === setting || (value !== "quorum" && value !== "ward")) return;
    start(async () => {
      try {
        await execute(value);
        toast.success("Sustaining setting updated.");
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Could not save the setting.");
      }
    });
  }

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-medium">Calling</h2>
      <FieldSet className="min-w-0">
        <FieldLegend id="aaronic-sustaining" variant="label">Aaronic Priesthood quorum leadership sustainings</FieldLegend>
        <RadioGroup
          aria-labelledby="aaronic-sustaining"
          value={setting}
          onValueChange={change}
          disabled={pending}
          className="sm:grid-cols-2"
        >
          {choices.map(({ value, title, description }) => (
            <FieldLabel key={value} htmlFor={`sustain-${value}`}>
              <Field orientation="horizontal">
                <RadioGroupItem value={value} id={`sustain-${value}`} />
                <FieldContent>
                  <FieldTitle>{title}</FieldTitle>
                  <FieldDescription>{description}</FieldDescription>
                </FieldContent>
              </Field>
            </FieldLabel>
          ))}
        </RadioGroup>
        <FieldDescription>
          Scheduled callings and those past Sustain keep their current workflow.
        </FieldDescription>
      </FieldSet>
    </section>
  );
}
