import { useState } from "react";
import { IconArrowRight } from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import { TaskDetailSelect } from "@/app/tasks/task-detail-select";
import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { planningPositions, positionKey, singleton } from "@/lib/callings/catalog";
import type { Assignment, Position } from "@/lib/callings/types";
import { organisations } from "@/lib/tasks/calling-details";
import { sectionKey, sections } from "./board-view";
import { useCallingLabels } from "./use-calling-labels";

export function AddCalling({
  assigned,
  organisation: initial,
  choose,
  cancel,
}: {
  assigned: Assignment[];
  organisation?: string;
  choose: (position: Position) => void;
  cancel: () => void;
}) {
  const t = useTranslations("callings");
  const tCommon = useTranslations("common");
  const labels = useCallingLabels();
  const [organisation, setOrganisation] = useState(initial ?? "");
  const [section, setSection] = useState("main");
  const [mode, setMode] = useState("preset");
  const [selected, setSelected] = useState<string | null>(null);
  const [custom, setCustom] = useState("");
  const positions = planningPositions(assigned).filter((p) => p.organisation === organisation);
  const groups = sections(positions).filter((g) => g.label);
  const group = groups.find((g) => g.value === section);
  const filled = new Set(assigned.filter((row) => row.memberId).map((row) => positionKey(row.position)));
  const options = positions.filter(
    (p) => sectionKey(p) === section && (!singleton(p) || !filled.has(positionKey(p))),
  );
  const customMode = mode === "custom" || !options.length;
  const title = custom.trim();
  const position = customMode
    ? title
      ? { organisation, ...group?.placement, title }
      : null
    : options.find((p) => positionKey(p) === selected);
  const sectionLabel =
    organisation === "aaronic_priesthood_quorums"
      ? t("add.quorumOptional")
      : organisation === "young_women"
        ? t("add.classOptional")
        : t("add.subgroupOptional");

  return (
    <>
      <DialogHeader className="pr-7">
        <DialogTitle>{t("add.title")}</DialogTitle>
        <DialogDescription>{t("add.description")}</DialogDescription>
      </DialogHeader>
      <form
        className="flex flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (position && organisation) choose(position);
        }}
      >
        <TaskDetailSelect
          label={t("add.organisation")}
          options={organisations.map(({ value }) => ({ value, label: labels.organisation(value) }))}
          value={organisation}
          onChange={(value) => {
            setOrganisation(value);
            setSection("main");
            setSelected(null);
          }}
        />
        {!!groups.length && (
          <TaskDetailSelect
            label={sectionLabel}
            options={[
              { value: "main", label: t("add.organisationLevel") },
              ...groups.map((g) => ({
                value: g.value,
                label: labels.section(g.placement) + (g.age ? " · " + t("ageRange", g.age) : ""),
              })),
            ]}
            value={section}
            onChange={(value) => {
              setSection(value);
              setSelected(null);
            }}
          />
        )}
        {organisation && (
          <Field className="gap-2">
            {!!options.length && (
              <Tabs value={mode} onValueChange={setMode}>
                <FieldLabel>{t("add.calling")}</FieldLabel>
                <TabsList aria-label={t("add.callingType")} className="w-full">
                  <TabsTrigger value="preset">{t("add.fromList")}</TabsTrigger>
                  <TabsTrigger value="custom">{t("add.customTitle")}</TabsTrigger>
                </TabsList>
              </Tabs>
            )}
            {customMode ? (
              <>
                <FieldLabel className={options.length ? "sr-only" : undefined} htmlFor="custom-calling">
                  {t("add.customTitle")}
                </FieldLabel>
                <Input
                  id="custom-calling"
                  placeholder={t("add.customPlaceholder")}
                  maxLength={140}
                  value={custom}
                  onChange={(e) => setCustom(e.target.value)}
                />
              </>
            ) : (
              <>
                <FieldLabel htmlFor="select-calling" className="sr-only">
                  {t("add.calling")}
                </FieldLabel>
                <Combobox
                  id="select-calling"
                  items={options.map((p) => ({ value: positionKey(p), label: labels.short(p) }))}
                  value={selected}
                  placeholder={t("add.choose")}
                  searchPlaceholder={t("add.search")}
                  onChange={setSelected}
                />
              </>
            )}
          </Field>
        )}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={cancel}>
            {tCommon("cancel")}
          </Button>
          <Button type="submit" disabled={!organisation || !position}>
            {t("add.chooseMember")} <IconArrowRight data-icon="inline-end" />
          </Button>
        </DialogFooter>
      </form>
    </>
  );
}
