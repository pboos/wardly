import { useMemo } from "react";
import { useTranslations } from "next-intl";
import {
  organisationHeading,
  organisationLabel,
  positionName,
  priestsPresidentLabels,
  sectionLabel,
  shortPositionLabel,
  type Translator,
} from "@/lib/callings/labels";
import type { Position } from "@/lib/callings/types";

/** Translated calling catalogue labels for the current locale. */
export function useCallingLabels() {
  const t = useTranslations() as Translator;
  return useMemo(
    () => ({
      organisation: (value: string) => organisationLabel(value, t),
      heading: (value: string) => organisationHeading(value, t),
      section: (position: Pick<Position, "quorum" | "group">) => sectionLabel(position, t),
      position: (position: Position) => positionName(position, t),
      short: (position: Position) => shortPositionLabel(position, t),
      priestsPresident: priestsPresidentLabels(t),
    }),
    [t],
  );
}
