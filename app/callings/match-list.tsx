import { useState } from "react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useFormatDate } from "@/components/use-format-date";
import { positionKey, presets } from "@/lib/callings/catalog";
import type { Match } from "@/lib/callings/import";
import type { Member } from "@/lib/callings/types";
import { fullName } from "./board-view";
import { useCallingLabels } from "./use-calling-labels";

export function MatchList({
  matches,
  members,
  update,
}: {
  matches: Match[];
  members: Member[];
  update: (index: number, match: Match) => void;
}) {
  const t = useTranslations("callings");
  const { calendar } = useFormatDate();
  const labels = useCallingLabels();
  const unknown = t("unknownMember");
  const [search, setSearch] = useState("");
  const [edit, setEdit] = useState<number>();
  const byId = new Map(members.map((m) => [m.id, m]));
  const choices = members
    .filter((m) => !m.moved)
    .map((m) => ({
      value: m.id,
      label: fullName(m, unknown) + (m.birth ? " · " + calendar(m.birth) : ""),
    }));
  const positions = new Map([...presets(), ...matches.map((m) => m.position)].map((p) => [positionKey(p), p]));
  const options = Array.from(positions, ([value, p]) => ({ value, label: labels.position(p) }));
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
      labels.position(position),
      memberId && fullName(byId.get(memberId), unknown),
    ]
      .join(" ")
      .toLowerCase()
      .includes(search.trim().toLowerCase());
  });
  return (
    <>
      <Field>
        <FieldLabel htmlFor="search-report" className="sr-only">
          {t("match.search")}
        </FieldLabel>
        <Input
          id="search-report"
          type="search"
          value={search}
          placeholder={t("match.searchPlaceholder")}
          onChange={(e) => setSearch(e.target.value)}
        />
      </Field>
      <div className="min-h-28 divide-y overflow-y-auto overscroll-contain">
        {!visible.length && <p>{t("match.noMatches")}</p>}
        {visible.map((i) => {
          const match = matches[i];
          const { source, position, memberId, skipped } = match;
          return (
            <div key={i} className="flex flex-col gap-2 py-3">
              <div className="flex items-center gap-2">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">
                    {source.name ?? t("vacant")}
                    {source.sustained && (
                      <span className="text-xs font-normal text-muted-foreground"> · {calendar(source.sustained)}</span>
                    )}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {source.organisation} · {source.title}
                  </p>
                  <p className="mt-1 text-sm">
                    {skipped ? (
                      <Badge variant="secondary">{t("match.skipped")}</Badge>
                    ) : (
                      <>
                        {unresolved(match) ? (
                          <Badge variant="outline">{t("match.needsMatch")}</Badge>
                        ) : (
                          memberId && fullName(byId.get(memberId), unknown)
                        )}
                        {source.name && " · "}
                        {labels.position(position)}
                      </>
                    )}
                  </p>
                </div>
                <Button variant="outline" size="sm" onClick={() => setEdit(edit === i ? undefined : i)}>
                  {edit === i ? t("match.done") : unresolved(match) ? t("match.match") : t("match.edit")}
                </Button>
              </div>
              {edit === i && (
                <>
                  {source.name && (
                    <Field>
                      <FieldLabel htmlFor="matched-member">{t("match.member")}</FieldLabel>
                      <Combobox
                        id="matched-member"
                        items={choices}
                        value={memberId}
                        clearable
                        placeholder={t("match.chooseMember")}
                        onChange={(id) => update(i, { ...match, memberId: id, skipped: false })}
                      />
                    </Field>
                  )}
                  <Field>
                    <FieldLabel htmlFor="matched-position">{t("match.calling")}</FieldLabel>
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
                    {skipped ? t("match.include") : t("match.skip")}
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
