import { useState } from "react";
import { IconArrowRight } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { positionKey, positionLabel, presets, singleton } from "@/lib/callings/catalog";
import type { Assignment, Position } from "@/lib/callings/types";
import { organisations } from "@/lib/tasks/calling-details";
import { organisationLabel } from "./board-view";

export function AddCalling({
  assigned,
  organisation,
  choose,
}: {
  assigned: Assignment[];
  organisation?: string;
  choose: (position: Position) => void;
}) {
  const [search, setSearch] = useState("");
  const [custom, setCustom] = useState("");
  const filled = new Set(assigned.filter((row) => row.memberId).map((row) => positionKey(row.position)));
  const options = new Map<string, Position>();
  for (const position of [...presets(), ...assigned.map((row) => row.position)]) {
    const key = positionKey(position);
    if (organisation && position.organisation !== organisation) continue;
    if (singleton(position) && filled.has(key)) continue;
    if (positionLabel(position).toLowerCase().includes(search.trim().toLowerCase())) options.set(key, position);
  }
  const title = custom.trim();

  return (
    <>
      <DialogHeader className="pr-7">
        <DialogTitle>Add calling{organisation && ` · ${organisationLabel(organisation)}`}</DialogTitle>
        <DialogDescription>
          Choose a calling, then select a member. To replace someone, select them on the chart.
        </DialogDescription>
      </DialogHeader>
      <Field>
        <FieldLabel htmlFor="calling-search" className="sr-only">
          Search callings
        </FieldLabel>
        <Input
          type="search"
          id="calling-search"
          placeholder="Search callings"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </Field>
      <div className="min-h-20 overflow-y-auto overscroll-contain">
        {!options.size && <p className="text-muted-foreground">No available callings</p>}
        {organisations.map(({ value, label }) => {
          const roles = [...options.values()].filter((position) => position.organisation === value);
          return (
            roles.length > 0 && (
              <section key={value}>
                <h3 className="sticky top-0 bg-muted px-2 py-1.5 text-xs font-medium">{label}</h3>
                {roles.map((position) => (
                  <Button
                    key={positionKey(position)}
                    variant="ghost"
                    className="h-auto min-h-10 w-full justify-start px-2 text-left whitespace-normal wrap-anywhere"
                    onClick={() => choose(position)}
                  >
                    {positionLabel(position)}
                  </Button>
                ))}
              </section>
            )
          );
        })}
      </div>
      {(!organisation || organisation === "other") && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (title) choose({ organisation: "other", title });
          }}
        >
          <Field>
            <FieldLabel htmlFor="custom-calling">Custom title in Other Callings</FieldLabel>
            <div className="flex gap-2">
              <Input
                id="custom-calling"
                value={custom}
                maxLength={140}
                onChange={(event) => setCustom(event.target.value)}
              />
              <Button type="submit" disabled={!title}>
                Next <IconArrowRight data-icon="inline-end" />
              </Button>
            </div>
          </Field>
        </form>
      )}
    </>
  );
}
