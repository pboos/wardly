import { useId, useState } from "react";
import { IconCheck, IconChevronRight, IconX } from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { positionLabel } from "@/lib/callings/catalog";
import type { Assignment, Member, Run } from "@/lib/callings/types";
import { fullName, memberGroups, type BoardView } from "./board-view";
import { DraggableMember } from "./draggable-member";

export function MemberPool({
  data,
  assignment,
  variantId,
  today,
  pending,
  submit,
  clear,
  draggable,
}: {
  clear?: () => void;
  draggable?: boolean;
  data: BoardView;
  assignment?: Assignment;
  variantId?: string;
  today: string;
  pending: boolean;
  submit: Run;
}) {
  const t = useTranslations("callings.members");
  const tCallings = useTranslations("callings");
  const unknown = tCallings("unknownMember");
  const [search, setSearch] = useState("");
  const listId = useId();
  const [expanded, setExpanded] = useState({ available: true, serving: true, hidden: false });
  const [selected, setSelected] = useState<Member>();
  const position = assignment?.position;
  const incumbent = assignment?.memberId ? data.members.get(assignment.memberId) : undefined;
  const year = Number(today.slice(0, 4));
  const groups = memberGroups(data, today, search, position);

  return (
    <>
      <div className="flex flex-col gap-1">
        <div className="flex items-start justify-between gap-2">
          <h2 className="text-base font-semibold">{position ? positionLabel(position) : t("title")}</h2>
          {clear && position && (
            <Button size="icon-sm" variant="ghost" aria-label={t("showAll")} onClick={clear}>
              <IconX />
            </Button>
          )}
        </div>
        <p className="text-xs text-muted-foreground">
          {!variantId && position
            ? t("createVariant")
            : incumbent
              ? t("chooseReplacement", { name: fullName(incumbent, unknown) })
              : position
                ? t("chooseEligible")
                : t("selectCalling")}{" "}
          {t("agesFor", { year: String(year) })} {position && t("verify")}
        </p>
        {draggable && variantId && <p className="text-xs text-muted-foreground">{t("dragHint")}</p>}
      </div>
      <Field>
        <FieldLabel htmlFor="member-search" className="sr-only">
          {t("search")}
        </FieldLabel>
        <Input
          type="search"
          id="member-search"
          placeholder={t("search")}
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setSelected(undefined);
          }}
        />
      </Field>
      <div className="min-h-20 flex-1 overflow-y-auto overscroll-contain">
        {!groups.length && <p className="text-muted-foreground">{t("noMatches")}</p>}
        {groups.map(({ id, members }) => (
          <section key={id} className="mb-1 last:mb-0">
            <h3 className="sticky top-0 z-10 rounded-md bg-background">
              <Button
                variant="ghost"
                size="sm"
                className="w-full justify-start bg-muted px-2 text-xs font-semibold hover:bg-accent"
                aria-expanded={expanded[id]}
                aria-controls={`${listId}-${id}`}
                onClick={() => {
                  setExpanded({ ...expanded, [id]: !expanded[id] });
                  if (members.some(({ member }) => member.id === selected?.id)) setSelected(undefined);
                }}
              >
                <IconChevronRight aria-hidden className={expanded[id] ? "rotate-90" : ""} />
                {t(`groups.${id}`)}
                <span className="ml-auto tabular-nums">{members.length}</span>
              </Button>
            </h3>
            <div id={`${listId}-${id}`} hidden={!expanded[id]}>
              {expanded[id] &&
                members.map(({ member, age }) => {
                  const roles = data.serving.get(member.id);
                  const chosen = selected?.id === member.id;
                  const content = (
                    <span className="grid w-full min-w-0 grid-cols-[minmax(0,1fr)_auto] gap-x-2 wrap-anywhere">
                      <span>
                        {fullName(member, unknown)}
                        {member.excluded.map((tag) => (
                          <Badge key={tag} variant="outline" className="ml-1 max-w-full">
                            {tag}
                          </Badge>
                        ))}
                      </span>
                      <span className="flex items-center gap-1 self-start text-xs leading-5 font-normal text-muted-foreground tabular-nums">
                        {chosen && <IconCheck className="size-4 text-foreground" />}
                        {age === null ? t("ageUnknown") : t("age", { age })}
                      </span>
                      {roles && (
                        <span className="col-span-full text-xs font-normal text-muted-foreground">
                          {roles.map(positionLabel).join(" · ")}
                        </span>
                      )}
                    </span>
                  );
                  const item = position && variantId ? (
                    <Button
                      key={member.id}
                      disabled={pending}
                      variant={chosen ? "secondary" : "ghost"}
                      aria-pressed={chosen}
                      className="h-auto min-h-11 w-full px-2 py-2 text-left whitespace-normal"
                      onClick={() => setSelected(chosen ? undefined : member)}
                    >
                      {content}
                    </Button>
                  ) : (
                    <div key={member.id} className="px-2 py-2">
                      {content}
                    </div>
                  );
                  return draggable && variantId ? (
                    <DraggableMember key={member.id} memberId={member.id}>
                      {item}
                    </DraggableMember>
                  ) : (
                    item
                  );
                })}
            </div>
          </section>
        ))}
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
              {t("releaseOnly")}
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
              {selected
                ? t(incumbent ? "replaceWith" : "planCallFor", { name: fullName(selected, unknown) })
                : t(incumbent ? "replace" : "planCall")}
            </Button>
          )}
        </div>
      )}
    </>
  );
}
