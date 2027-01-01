import { type ReactNode, useMemo, useState, useSyncExternalStore } from "react";
import { IconListCheck, IconPlus, IconTrash, IconUsers } from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Board, Run, Variant } from "@/lib/callings/types";
import { AddCalling } from "./add-calling";
import { boardView, fullName, type Panel } from "./board-view";
import { DragPlanProvider } from "./drag-plan-provider";
import { OrganisationChart } from "./organisation-chart";
import { EditChange } from "./edit-change";
import { MemberPool } from "./member-pool";
import { PoolDropZone } from "./pool-drop-zone";
import { ReviewChanges } from "./review-changes";

const wide = () => window.matchMedia("(min-width: 64rem)");
function subscribe(resize: () => void) {
  const media = wide();
  media.addEventListener("change", resize);
  return () => media.removeEventListener("change", resize);
}

export function OrganisationBoard({
  board,
  tabs,
  variant,
  run,
  pending,
}: {
  board: Board;
  tabs: ReactNode;
  variant: Variant | null;
  run: Run;
  pending: boolean;
}) {
  const t = useTranslations("callings");
  const tCommon = useTranslations("common");
  const data = useMemo(() => boardView(board, variant), [board, variant]);
  const [panel, open] = useState<Panel | null>(null);
  const desktop = useSyncExternalStore(
    subscribe,
    () => wide().matches,
    () => false,
  );
  const selected = panel?.view === "members" ? panel.assignment : undefined;
  const entry = panel?.view === "edit" ? data.changes.find(({ change }) => change.id === panel.id) : undefined;
  const conflicts = data.changes.filter(({ state }) => state === "conflict").length;
  const review = () => open({ view: "review" });
  const today = variant ? variant.year + "-01-01" : board.today;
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
      today={today}
      clear={desktop ? () => open(null) : undefined}
      pending={pending}
      submit={submit}
      draggable={desktop}
    />
  );
  return (
    <DragPlanProvider data={data} today={today} variantId={variant?.id} pending={pending} submit={submit}>
      <section aria-label={t("board.region")} className="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {tabs}
          {variant && (
            <Button
              variant="ghost"
              size="icon"
              className="text-muted-foreground hover:text-destructive"
              aria-label={t("board.deleteVariant")}
              title={t("board.deleteVariantNamed", { name: variant.name })}
              disabled={pending}
              onClick={() => open({ view: "delete" })}
            >
              <IconTrash />
            </Button>
          )}
          <Button
            className="lg:hidden"
            variant="outline"
            disabled={pending}
            onClick={() => open({ view: "members" })}
          >
            <IconUsers data-icon="inline-start" /> {t("board.members")}
          </Button>
          {variant && (
            <>
              <Button variant="outline" disabled={pending} onClick={review}>
                <IconListCheck data-icon="inline-start" /> {t("board.changes", { count: data.changes.length })}
                {conflicts > 0 && <Badge variant="destructive">{t("board.conflicts", { count: conflicts })}</Badge>}
              </Button>
              <Button disabled={pending} onClick={() => open({ view: "add" })}>
                <IconPlus data-icon="inline-start" /> {t("board.addCalling")}
              </Button>
            </>
          )}
          <div className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground sm:ml-auto">
            {t("board.tenure")}
            <Badge variant="memberTag" data-color="green">
              {t("board.tenureShort")}
            </Badge>
            <Badge variant="memberTag" data-color="amber">
              {t("board.tenureMedium")}
            </Badge>
            <Badge variant="memberTag" data-color="rose">
              {t("board.tenureLong")}
            </Badge>
          </div>
        </div>
        <div className="grid min-h-0 flex-1 grid-cols-1 grid-rows-1 gap-3.5 lg:grid-cols-[16.75rem_minmax(0,1fr)]">
          {desktop && (
            <PoolDropZone
              label={t("board.memberList")}
              className="flex min-h-0 flex-col gap-3 overflow-y-auto overscroll-contain rounded-xl border p-3.5 text-sm wrap-anywhere"
            >
              {members}
            </PoolDropZone>
          )}
          <OrganisationChart
            data={data}
            variant={!!variant}
            pending={pending}
            today={board.today}
            open={open}
            selected={selected}
          />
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
                <DialogTitle className="sr-only">{t("board.wardMembers")}</DialogTitle>
                <DialogDescription className="sr-only">{t("board.searchDirectory")}</DialogDescription>
                {members}
              </>
            )}
            {panel?.view === "add" && (
              <AddCalling
                assigned={data.assigned}
                cancel={() => open(null)}
                organisation={panel.organisation}
                choose={(position) =>
                  open({ view: "members", assignment: { position, memberId: null, sustained: null } })
                }
              />
            )}
            {panel?.view === "delete" && variant && (
              <>
                <DialogHeader>
                  <DialogTitle>{t("board.deleteTitle", { name: variant.name })}</DialogTitle>
                  <DialogDescription>{t("board.deleteDescription")}</DialogDescription>
                </DialogHeader>
                <DialogFooter>
                  <Button variant="outline" disabled={pending} onClick={() => open(null)}>
                    {tCommon("cancel")}
                  </Button>
                  <Button
                    variant="destructive"
                    disabled={pending}
                    onClick={() => submit({ action: "deleteVariant", variantId: variant.id })}
                  >
                    {t("board.deleteVariant")}
                  </Button>
                </DialogFooter>
              </>
            )}
            {panel?.view === "review" && (
              <ReviewChanges data={data} edit={(id) => open({ view: "edit", id, fromReview: true })} />
            )}
            {panel?.view === "edit" && entry && (
              <EditChange
                key={entry.change.id}
                name={fullName(data.members.get(entry.change.memberId), t("unknownMember"))}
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
    </DragPlanProvider>
  );
}
