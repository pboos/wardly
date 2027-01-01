import { useEffect, useRef, useState } from "react";
import { IconChevronDown, IconChevronLeft, IconChevronRight, IconSearch } from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { positionLabel } from "@/lib/callings/catalog";
import { changeCards, fullName } from "./board-view";
import { OrganisationCard, type ChartProps } from "./organisation-card";
import styles from "./organisation-chart.module.css";

export function OrganisationChart(props: ChartProps) {
  const t = useTranslations("callings");
  const { data, variant } = props;
  const viewport = useRef<HTMLDivElement>(null);
  const [search, setSearch] = useState("");
  const [hideVacancies, setHideVacancies] = useState(false);
  const [changesOnly, setChangesOnly] = useState(false);
  const query = search.trim().toLowerCase();
  const cards = (changesOnly ? changeCards(data.changes) : data.cards)
    .map((card) => ({
      ...card,
      groups: card.groups
        .map((group) => ({
          ...group,
          rows: group.rows.filter((row) => {
            if (!row.memberId && hideVacancies) return false;
            if (!query) return true;
            const person = row.memberId ? fullName(data.members.get(row.memberId), t("unknownMember")) : t("vacant");
            return [card.label, group.label, positionLabel(row.position), person]
              .join(" ")
              .toLowerCase()
              .includes(query);
          }),
        }))
        .filter((group) => group.rows.length),
    }))
    .filter((card) => card.groups.length);
  const bishopric = cards.find((c) => c.organisation === "bishopric");
  // Stake callings sit outside the ward hierarchy, so they are not connected to the bishopric.
  const stake = cards.find((c) => c.organisation === "stake");
  const branches = cards.filter((c) => c !== bishopric && c !== stake);

  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  useEffect(() => {
    const area = viewport.current;
    if (!area) return;
    const update = () => {
      setCanScrollLeft(area.scrollLeft > 1);
      setCanScrollRight(area.scrollLeft + area.clientWidth < area.scrollWidth - 1);
    };
    const observer = new ResizeObserver(update);
    observer.observe(area);
    if (area.firstElementChild) observer.observe(area.firstElementChild);
    area.addEventListener("scroll", update);
    return () => {
      observer.disconnect();
      area.removeEventListener("scroll", update);
    };
  }, [branches.length]);

  function jump(organisation: string) {
    const area = viewport.current;
    const target = area?.querySelector<HTMLElement>(`[data-org="${organisation}"]`);
    if (!target || !area) return;
    const { left, top, width } = target.getBoundingClientRect();
    const bounds = area.getBoundingClientRect();
    area.scrollBy({ left: left - bounds.left - (area.clientWidth - width) / 2, top: top - bounds.top - 12 });
  }

  function step(direction: number) {
    const area = viewport.current;
    const branch = area?.querySelector<HTMLElement>("[data-branch]");
    const sibling = branch?.nextElementSibling;
    if (!area || !branch || !sibling) return;
    const distance = sibling.getBoundingClientRect().x - branch.getBoundingClientRect().x;
    area.scrollBy({ left: direction * distance });
  }

  return (
    <div className="flex min-h-0 min-w-0 flex-col overflow-hidden rounded-xl border">
      <div className="flex flex-wrap items-center gap-2 border-b px-3 py-2.5">
        <div className="relative min-w-36 flex-1 sm:max-w-64">
          <IconSearch className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
          <Input
            className="pl-8"
            aria-label={t("chart.search")}
            type="search"
            placeholder={t("chart.searchPlaceholder")}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              viewport.current?.scrollTo(0, 0);
            }}
          />
        </div>
        <Label className="mx-2 text-[13px] font-medium">
          <Checkbox
            checked={hideVacancies}
            disabled={changesOnly}
            onCheckedChange={(v) => {
              setHideVacancies(v === true);
              viewport.current?.scrollTo(0, 0);
            }}
          />
          {t("chart.hideVacancies")}
        </Label>
        {variant && (
          <Label className="mx-2 text-[13px] font-medium">
            <Checkbox
              checked={changesOnly}
              onCheckedChange={(v) => {
                setChangesOnly(v === true);
                viewport.current?.scrollTo(0, 0);
              }}
            />
            {t("chart.changesOnly")}
          </Label>
        )}
        <div className="ml-auto flex gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" disabled={!cards.length}>
                <span className="sm:hidden">{t("chart.jumpTo")}</span>
                <span className="hidden sm:inline">{t("chart.jumpToOrganisation")}</span>{" "}
                <IconChevronDown data-icon="inline-end" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-max">
              {cards.map((c) => (
                <DropdownMenuItem key={c.organisation} onSelect={() => jump(c.organisation)}>
                  <span className="size-3 rounded-sm" style={{ backgroundColor: c.color }} />
                  {c.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <Button
            variant="outline"
            size="icon"
            disabled={!canScrollLeft}
            aria-label={t("chart.scrollLeft")}
            onClick={() => step(-1)}
          >
            <IconChevronLeft />
          </Button>
          <Button
            variant="outline"
            size="icon"
            disabled={!canScrollRight}
            aria-label={t("chart.scrollRight")}
            onClick={() => step(1)}
          >
            <IconChevronRight />
          </Button>
        </div>
      </div>
      <div ref={viewport} className={styles.viewport} role="region" aria-label={t("chart.region")} tabIndex={0}>
        {!cards.length ? (
          <p className="p-3 text-sm text-muted-foreground">
            {changesOnly && !data.changes.length
              ? t("chart.noChanges")
              : data.cards.length || changesOnly
                ? t("chart.noMatches")
                : variant
                  ? t("chart.startPlan")
                  : t("chart.importFirst")}
          </p>
        ) : (
          <div className={styles.tree}>
            {stake && (
              <div className={styles.stake}>
                <OrganisationCard card={stake} {...props} />
              </div>
            )}
            {bishopric && (
              <div className={styles.root}>
                <OrganisationCard card={bishopric} {...props} />
              </div>
            )}
            {branches.length > 0 && (
              <div className={styles.branches}>
                {branches.map((card) => (
                  <div key={card.organisation} className={styles.branch} data-branch>
                    <OrganisationCard card={card} {...props} />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
