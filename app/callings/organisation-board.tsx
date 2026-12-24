import { useMemo, useState, useSyncExternalStore } from "react";
import { IconListCheck, IconPlus, IconUsers } from "@tabler/icons-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { positionLabel } from "@/lib/callings/catalog";
import type { Board, Run, Variant } from "@/lib/callings/types";
import { AddCalling } from "./add-calling";
import { boardView, fullName, type Panel } from "./board-view";
import { CallingRow } from "./calling-row";
import { EditChange } from "./edit-change";
import { MemberPool } from "./member-pool";
import { ReviewChanges } from "./review-changes";

const wide = () => window.matchMedia("(min-width: 64rem)");
function subscribe(resize: () => void) {
  const media = wide();
  media.addEventListener("change", resize);
  return () => media.removeEventListener("change", resize);
}

export function OrganisationBoard({
  board,
  variant,
  run,
  pending,
}: {
  board: Board;
  variant: Variant | null;
  run: Run;
  pending: boolean;
}) {
  const data = useMemo(() => boardView(board, variant), [board, variant]);
  const [panel, open] = useState<Panel | null>(null);
  const desktop = useSyncExternalStore(
    subscribe,
    () => wide().matches,
    () => false,
  );
  const [search, setSearch] = useState("");
  const [hideVacancies, setHideVacancies] = useState(false);
  const selected = panel?.view === "members" ? panel.assignment : undefined;
  const entry = panel?.view === "edit" ? data.changes.find(({ change }) => change.id === panel.id) : undefined;
  const conflicts = data.changes.filter(({ state }) => state === "conflict").length;
  const review = () => open({ view: "review" });
  const submit: Run = async (command) => {
    const saved = await run(command);
    if (saved) {
      if (panel?.view === "edit" && panel.fromReview) review();
      else open(null);
    }
    return saved;
  };

  const members = (
    <MemberPool
      key={selected ? JSON.stringify(selected) : "all"}
      data={data}
      assignment={selected}
      variantId={variant?.id}
      today={variant ? variant.year + "-01-01" : board.today}
      clear={desktop ? () => open(null) : undefined}
      pending={pending}
      submit={submit}
    />
  );
  const query = search.trim().toLowerCase();
  const cards = data.cards
    .map((card) => ({
      ...card,
      rows: card.rows.filter((row) => {
        if (!row.memberId && hideVacancies) return false;
        const person = row.memberId ? fullName(data.members.get(row.memberId)) : "Vacant";
        return [card.label, positionLabel(row.position), person].join(" ").toLowerCase().includes(query);
      }),
    }))
    .filter((card) => card.rows.length);

  return (
    <section aria-label="Organisation chart" className="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Input
          className="w-full sm:w-64"
          aria-label="Search chart"
          type="search"
          placeholder="Find a calling or member"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Label className="mr-2 font-normal">
          <Checkbox checked={hideVacancies} onCheckedChange={(v) => setHideVacancies(v === true)} />
          Hide vacancies
        </Label>
        <Button
          className="lg:hidden"
          variant="outline"
          disabled={pending}
          onClick={() => open({ view: "members" })}
        >
          <IconUsers data-icon="inline-start" /> Members
        </Button>
        {variant && (
          <>
            <Button variant="outline" disabled={pending} onClick={review}>
              <IconListCheck data-icon="inline-start" /> Changes · {data.changes.length}
              {conflicts > 0 && <Badge variant="destructive">{conflicts} in conflict</Badge>}
            </Button>
            <Button disabled={pending} onClick={() => open({ view: "add" })}>
              <IconPlus data-icon="inline-start" /> Add calling
            </Button>
          </>
        )}
        <div className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground sm:ml-auto">
          Tenure
          <Badge variant="memberTag" data-color="green">
            Under 2y
          </Badge>
          <Badge variant="memberTag" data-color="amber">
            2 to &lt;5y
          </Badge>
          <Badge variant="memberTag" data-color="rose">
            5y+
          </Badge>
        </div>
      </div>
      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[18rem_minmax(0,1fr)]">
        {desktop && (
          <aside
            aria-label="Member list"
            className="flex min-h-0 flex-col gap-3 overflow-y-auto rounded-xl border p-3 text-sm wrap-anywhere"
          >
            {members}
          </aside>
        )}
        <div className="min-w-0 lg:overflow-auto lg:overscroll-contain">
          {cards.length === 0 && (
            <p className="p-3 text-sm text-muted-foreground">
              {data.cards.length
                ? "No matching callings."
                : variant
                  ? "Use Add calling to start this plan."
                  : "Import a report to see the organisation chart."}
            </p>
          )}
          <div className="columns-1 gap-3 p-0.5 sm:columns-2 xl:columns-3 2xl:columns-4 min-[1900px]:columns-5">
            {cards.map(({ label, organisation, rows }) => (
              <Card key={label} size="sm" className="mb-3 break-inside-avoid gap-1 pt-0 pb-1">
                <CardHeader className="min-h-11 items-center bg-muted px-3 py-1">
                  <CardTitle>
                    <h2 className="wrap-anywhere">{label}</h2>
                  </CardTitle>
                  {variant && (
                    <CardAction>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Add calling in ${label}`}
                        disabled={pending}
                        onClick={() => open({ view: "add", organisation })}
                      >
                        <IconPlus />
                      </Button>
                    </CardAction>
                  )}
                </CardHeader>
                <CardContent className="flex flex-col gap-0.5 px-1">
                  {rows.map((row, index) => (
                    <CallingRow
                      key={row.change?.id ?? index}
                      selected={row === selected}
                      row={row}
                      today={board.today}
                      data={data}
                      open={open}
                    />
                  ))}
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </div>
      <Dialog
        open={panel !== null && !(desktop && panel.view === "members") && (panel.view !== "edit" || !!entry)}
        onOpenChange={(shown) => {
          if (!shown && !pending) open(null);
        }}
      >
        <DialogContent
          showCloseButton={!pending}
          className="flex max-h-[90dvh] flex-col gap-4 overflow-y-auto p-4 wrap-anywhere sm:max-w-lg sm:p-6"
        >
          {panel?.view === "members" && (
            <>
              <DialogTitle className="sr-only">Ward members</DialogTitle>
              <DialogDescription className="sr-only">Search the ward directory.</DialogDescription>
              {members}
            </>
          )}
          {panel?.view === "add" && (
            <AddCalling
              assigned={data.assigned}
              organisation={panel.organisation}
              choose={(position) =>
                open({ view: "members", assignment: { position, memberId: null, sustained: null } })
              }
            />
          )}
          {panel?.view === "review" && (
            <ReviewChanges data={data} edit={(id) => open({ view: "edit", id, fromReview: true })} />
          )}
          {panel?.view === "edit" && entry && (
            <EditChange
              key={entry.change.id}
              name={fullName(data.members.get(entry.change.memberId))}
              change={entry.change}
              state={entry.state}
              users={board.users}
              pending={pending}
              submit={submit}
              back={panel.fromReview ? review : undefined}
            />
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
