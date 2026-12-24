import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { positionKey, positionLabel, presets } from "@/lib/callings/catalog";
import type { Match } from "@/lib/callings/import";
import type { Member } from "@/lib/callings/types";
import { fullName } from "./board-view";

export function MatchList({
  matches,
  members,
  update,
}: {
  matches: Match[];
  members: Member[];
  update: (index: number, match: Match) => void;
}) {
  const [search, setSearch] = useState("");
  const [edit, setEdit] = useState<number>();
  const byId = new Map(members.map((m) => [m.id, m]));
  const choices = members
    .filter((m) => !m.moved)
    .map((m) => ({
      value: m.id,
      label: fullName(m) + (m.birth ? " · " + m.birth : ""),
    }));
  const positions = new Map([...presets(), ...matches.map((m) => m.position)].map((p) => [positionKey(p), p]));
  const options = Array.from(positions, ([value, p]) => ({ value, label: positionLabel(p) }));
  const unresolved = (m: Match) => !!m.source.name && !m.memberId && !m.skipped;
  const [indices] = useState(() =>
    matches.map((_, i) => i).sort((a, b) => Number(unresolved(matches[b])) - Number(unresolved(matches[a]))),
  );
  const visible = indices.filter((i) => {
    const { source, position, memberId } = matches[i];
    return [
      source.name,
      source.title,
      source.organisation,
      positionLabel(position),
      memberId && fullName(byId.get(memberId)),
    ]
      .join(" ")
      .toLowerCase()
      .includes(search.trim().toLowerCase());
  });
  return (
    <>
      <Field>
        <FieldLabel htmlFor="search-report" className="sr-only">
          Search report
        </FieldLabel>
        <Input
          id="search-report"
          type="search"
          value={search}
          placeholder="Search names or callings"
          onChange={(e) => setSearch(e.target.value)}
        />
      </Field>
      <div className="min-h-28 divide-y overflow-y-auto overscroll-contain">
        {!visible.length && <p>No matching report rows.</p>}
        {visible.map((i) => {
          const match = matches[i];
          const { source, position, memberId, skipped } = match;
          return (
            <div key={i} className="flex flex-col gap-2 py-3">
              <div className="flex items-center gap-2">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">
                    {source.name ?? "Vacant"}
                    {source.sustained && (
                      <span className="text-xs font-normal text-muted-foreground"> · {source.sustained}</span>
                    )}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {source.organisation} · {source.title}
                  </p>
                  <p className="mt-1 text-sm">
                    {skipped ? (
                      <Badge variant="secondary">Skipped</Badge>
                    ) : (
                      <>
                        {unresolved(match) ? (
                          <Badge variant="outline">Needs match</Badge>
                        ) : (
                          memberId && fullName(byId.get(memberId))
                        )}
                        {source.name && " · "}
                        {positionLabel(position)}
                      </>
                    )}
                  </p>
                </div>
                <Button variant="outline" size="sm" onClick={() => setEdit(edit === i ? undefined : i)}>
                  {edit === i ? "Done" : unresolved(match) ? "Match" : "Edit"}
                </Button>
              </div>
              {edit === i && (
                <>
                  {source.name && (
                    <Field>
                      <FieldLabel htmlFor="matched-member">Ward member</FieldLabel>
                      <Combobox
                        id="matched-member"
                        items={choices}
                        value={memberId}
                        clearable
                        placeholder="Choose a member"
                        onChange={(id) => update(i, { ...match, memberId: id, skipped: false })}
                      />
                    </Field>
                  )}
                  <Field>
                    <FieldLabel htmlFor="matched-position">Calling</FieldLabel>
                    <Combobox
                      id="matched-position"
                      items={options}
                      value={positionKey(position)}
                      onChange={(key) => {
                        const selected = key && positions.get(key);
                        if (selected) update(i, { ...match, position: selected, skipped: false });
                      }}
                    />
                  </Field>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      update(i, { ...match, skipped: !skipped });
                      setEdit(undefined);
                    }}
                  >
                    {skipped ? "Include row" : "Skip this row"}
                  </Button>
                </>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}
