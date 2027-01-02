import { callingRole, organisations, quorums } from "../tasks/calling-details";
import { classRoles, groupNames, classNames } from "./catalog-aliases";
import type { Position } from "./types";

/** Accepts root `useTranslations()`, `getTranslations()` and `createTranslator()` results. */
export type Translator = {
  (key: string, values?: Record<string, string>): string;
  has?: (key: string) => boolean;
};

const prefix = "callings.catalog.";
const knownGroups = new Set([...groupNames, ...classNames].map((names) => names[0] as string));
const femaleOrganisations = new Set(["relief_society", "young_women"]);
const femalePrimaryRoles = new Set(["president", "first_counselor", "second_counselor", "secretary"]);

function translate(t: Translator, key: string, fallback: string, values?: Record<string, string>) {
  if (t.has) return t.has(prefix + key) ? t(prefix + key, values) : fallback;
  const message = t(prefix + key, values);
  return message.endsWith(key) ? fallback : message;
}

function slug(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
}

export function organisationLabel(value: string, t: Translator): string {
  const english = organisations.find((o) => o.value === value)?.label;
  return english ? translate(t, `organisations.${value}`, english) : value;
}

/** Card heading; the Aaronic Priesthood card uses a shorter name. */
export function organisationHeading(value: string, t: Translator): string {
  if (value === "aaronic_priesthood_quorums") return translate(t, "aaronicHeading", "Aaronic Priesthood");
  return organisationLabel(value, t);
}

export function quorumLabel(quorum: string, t: Translator): string {
  const english = quorums.find((q) => q.value === quorum)?.label;
  return english ? translate(t, `quorums.${quorum}`, english) : quorum;
}

/** Built-in group names are translated; names entered or imported by the ward stay as they are. */
export function groupLabel(group: string, t: Translator): string {
  return knownGroups.has(group) ? translate(t, `groups.${slug(group)}`, group) : group;
}

export function sectionLabel({ quorum, group }: Pick<Position, "quorum" | "group">, t: Translator): string {
  if (quorum) return quorumLabel(quorum, t);
  return group ? groupLabel(group, t) : "";
}

function gender({ organisation, role = "" }: Position) {
  if (femaleOrganisations.has(organisation)) return "female";
  return organisation === "primary" && femalePrimaryRoles.has(role) ? "female" : "other";
}

function roleLabel(position: Position, t: Translator): string | undefined {
  const role = callingRole({ kind: "calling", ...position });
  if (!role) return;
  const key = position.quorum
    ? `quorumRoles.${position.quorum}.${role.value}`
    : `roles.${position.organisation}.${role.value}`;
  return translate(t, key, role.label);
}

function shortRoleLabel(position: Position, t: Translator): string | undefined {
  const role = callingRole({ kind: "calling", ...position });
  if (!role?.shortLabel) return roleLabel(position, t);
  const key = `short.${role.value.replace(/^adult_/, "")}`;
  return translate(t, key, role.shortLabel, { gender: gender(position) });
}

/** Compact label shown inside an organisation card, where the organisation is already visible. */
export function shortPositionLabel(position: Position, t: Translator): string {
  return position.title || shortRoleLabel(position, t) || organisationLabel(position.organisation, t);
}

/** Display counterpart of `positionLabel`: built-in labels are translated, ward titles are kept. */
export function positionName(position: Position, t: Translator): string {
  const { organisation, role, group, title } = position;
  if (organisation === "young_women" && group && !title && classRoles.some(([value]) => value === role)) {
    return `${shortRoleLabel(position, t)} (${groupLabel(group, t)})`;
  }
  const label = title || roleLabel(position, t) || organisationLabel(organisation, t);
  const section = group ? groupLabel(group, t) : title && position.quorum ? quorumLabel(position.quorum, t) : "";
  return section ? `${label} (${section})` : label;
}

/** The bishop serves as priests quorum president; this row mirrors the bishop. */
export function priestsPresidentLabels(t: Translator) {
  return {
    short: translate(t, "short.president", "President", { gender: "other" }),
    full: translate(t, "priestsPresident", "President (bishop)"),
  };
}
