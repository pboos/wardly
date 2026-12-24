import { useState } from "react";
import { IconCheck, IconX } from "@tabler/icons-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { eligible, positionKey, positionLabel } from "@/lib/callings/catalog";
import type { Assignment, Member, Run } from "@/lib/callings/types";
import { fullName, type BoardView } from "./board-view";

export function MemberPool({
  data,
  assignment,
  variantId,
  today,
  pending,
  submit,
  clear,
}: {
  clear?: () => void;
  data: BoardView;
  assignment?: Assignment;
  variantId?: string;
  today: string;
  pending: boolean;
  submit: Run;
}) {
  const [search, setSearch] = useState("");
  const [includeExcluded, setIncludeExcluded] = useState(false);
  const [selected, setSelected] = useState<Member>();
  const position = assignment?.position;
  const incumbent = assignment?.memberId ? data.members.get(assignment.memberId) : undefined;
  const year = Number(today.slice(0, 4));
  const query = search.trim().toLowerCase();
  const unavailable = new Set(
    data.changes
      .filter(({ change }) => position && positionKey(change.position) === positionKey(position))
      .map(({ change }) => change.memberId),
  );
  const matches = [...data.members.values()]
    .filter((member) => {
      if (member.moved || unavailable.has(member.id) || (!includeExcluded && member.excluded.length)) return false;
      if (
        position &&
        (!eligible(position, member, today, data.schoolPresident) ||
          data.serving.get(member.id)?.some((role) => positionKey(role) === positionKey(position)))
      )
        return false;
      return (
        fullName(member).toLowerCase().includes(query) ||
        `${member.last} ${member.first}`.toLowerCase().includes(query)
      );
    })
    .sort((a, b) => a.last.localeCompare(b.last) || a.first.localeCompare(b.first));
  const groups = [
    { label: "Without a calling", members: matches.filter((member) => !data.serving.has(member.id)) },
    { label: "Already serving", members: matches.filter((member) => data.serving.has(member.id)) },
  ];

  return (
    <>
      <div className="flex flex-col gap-1">
        <div className="flex items-start justify-between gap-2">
          <h2 className="text-base font-semibold">{position ? positionLabel(position) : "Members"}</h2>
          {clear && position && (
            <Button size="icon-sm" variant="ghost" aria-label="Show all members" onClick={clear}>
              <IconX />
            </Button>
          )}
        </div>
        <p className="text-xs text-muted-foreground">
          {!variantId && position
            ? "Create a variant to plan changes. "
            : incumbent
              ? `Choose a replacement for ${fullName(incumbent)} or plan a release only.`
              : position
                ? "Choose an eligible member."
                : "Select a calling to filter members."}{" "}
          Youth ages are for {year}. {position && "Verify ordination and group membership where required."}
        </p>
      </div>
      <FieldGroup className="gap-2">
        <Field>
          <FieldLabel htmlFor="member-search" className="sr-only">
            Search members
          </FieldLabel>
          <Input
            type="search"
            id="member-search"
            placeholder="Search members"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setSelected(undefined);
            }}
          />
        </Field>
        <Field orientation="horizontal">
          <Checkbox
            id="include-excluded"
            checked={includeExcluded}
            onCheckedChange={(checked) => {
              setIncludeExcluded(checked === true);
              setSelected(undefined);
            }}
          />
          <FieldLabel htmlFor="include-excluded">Include excluded members</FieldLabel>
        </Field>
      </FieldGroup>
      <div className="min-h-20 flex-1 overflow-y-auto overscroll-contain">
        {!matches.length && <p className="text-muted-foreground">No matching members</p>}
        {groups.map(
          ({ label, members }) =>
            members.length > 0 && (
              <section key={label}>
                <h3 className="sticky top-0 z-10 flex justify-between rounded-md bg-muted px-2 py-1.5 text-xs font-semibold">
                  {label} <span>{members.length}</span>
                </h3>
                {members.map((member) => {
                  const roles = data.serving.get(member.id);
                  const age = member.birth ? year - Number(member.birth.slice(0, 4)) : null;
                  const chosen = selected?.id === member.id;
                  const content = (
                    <span className="block min-w-0 flex-1 wrap-anywhere">
                      {fullName(member)}
                      {age !== null && age <= 18 && <span className="text-muted-foreground"> · {age}y</span>}
                      {member.excluded.map((tag) => (
                        <Badge key={tag} variant="outline" className="ml-1 max-w-full">
                          {tag}
                        </Badge>
                      ))}
                      {roles && (
                        <span className="block text-xs font-normal text-muted-foreground">
                          {roles.map(positionLabel).join(" · ")}
                        </span>
                      )}
                    </span>
                  );
                  return position && variantId ? (
                    <Button
                      key={member.id}
                      disabled={pending}
                      variant={chosen ? "secondary" : "ghost"}
                      aria-pressed={chosen}
                      className="h-auto min-h-11 w-full px-2 py-2 text-left whitespace-normal"
                      onClick={() => setSelected(chosen ? undefined : member)}
                    >
                      {content}
                      {chosen && <IconCheck data-icon="inline-end" />}
                    </Button>
                  ) : (
                    <div key={member.id} className="px-2 py-2">
                      {content}
                    </div>
                  );
                })}
              </section>
            ),
        )}
      </div>
      {position && variantId && (
        <div className="flex flex-col gap-2">
          {incumbent && !selected && (
            <Button
              variant="outline"
              disabled={pending}
              onClick={() =>
                submit({
                  action: "plan",
                  kind: "release",
                  variantId,
                  position,
                  memberId: incumbent.id,
                })
              }
            >
              Plan release only
            </Button>
          )}
          {(!incumbent || selected) && (
            <Button
              disabled={!selected || pending}
              className="h-auto min-h-9 whitespace-normal wrap-anywhere"
              onClick={() =>
                selected &&
                submit({
                  action: "plan",
                  kind: "call",
                  variantId,
                  position,
                  memberId: selected.id,
                  replaceId: incumbent?.id || undefined,
                })
              }
            >
              {incumbent ? "Replace" : "Plan call"}
              {selected && ` ${incumbent ? "with " : "for "}${fullName(selected)}`}
            </Button>
          )}
        </div>
      )}
    </>
  );
}
