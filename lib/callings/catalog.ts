import { callingRoles, organisations, quorums, callingRole, youthGroups } from "../tasks/calling-details";
import { suggestedCallingTitle } from "../tasks/calling-title";
import {
  classNames,
  classRoles,
  groupNames,
  organisationNames,
  roleAliases,
  titleAliases,
} from "./catalog-aliases";
import type { Member, PdfRow, Position } from "./types";

const aaronic = "aaronic_priesthood_quorums";
const youngWomen = "young_women";

function clean(value: string) {
  return value
    .normalize("NFC")
    .trim()
    .replace(/\s+/g, " ")
    .replace(/[‐‑‒–—]/g, "-");
}

function normalized(value = "") {
  return clean(value).toLowerCase();
}

const organisationByName = new Map<string, string>();
for (const { value, label } of organisations) {
  organisationByName.set(normalized(label), value);
  organisationByName.set(value, value);
}
for (const [label, value] of organisationNames) {
  organisationByName.set(normalized(label), value);
}

const groupByName = new Map<string, string>();
for (const [en, de] of groupNames) {
  groupByName.set(normalized(en), en);
  groupByName.set(normalized(de), en);
}

const sharedTitles = new Map([
  ["primary", new Set(["teacher", "activity_leader"])],
  ["sunday_school", new Set(["teacher"])],
]);

function rolePositions(organisation: string, quorum?: string): Position[] {
  return callingRoles(organisation, quorum).map(({ value: role }) =>
    quorum ? { organisation, role, quorum } : { organisation, role },
  );
}

const presetsByRole = organisations.flatMap(({ value }) => [
  ...rolePositions(value),
  ...(value === aaronic ? quorums.flatMap(({ value: quorum }) => rolePositions(value, quorum)) : []),
]);

const leadership = new Set(["president", "first_counselor", "second_counselor", "secretary"]);
const aaronicLeadership = new Set([...leadership, "first_assistant", "second_assistant"]);
const presidents = new Set(["president", "adult_president", "bishop"]);

export function presets(): Position[] {
  const positions = presetsByRole.flatMap((p): Position[] => {
    if (p.organisation !== youngWomen || !p.role || p.role.startsWith("adult_")) return [p];
    const grouped = youthGroups.map((g) => ({ ...p, group: g.name }));
    return leadership.has(p.role) ? grouped : [p, ...grouped];
  });
  return positions
    .sort((a, b) => Number(presidents.has(b.role ?? "")) - Number(presidents.has(a.role ?? "")))
    .map((position) => ({ ...position }));
}

function aliasKey(organisation: string, title: string) {
  return JSON.stringify([organisation, normalized(title)]);
}

const byTitle = new Map<string, Position>();
function register(position: Position, ...titles: string[]) {
  for (const title of titles.filter(Boolean)) {
    byTitle.set(aliasKey(position.organisation, title), position);
  }
}

for (const position of presetsByRole) {
  const details = { kind: "calling" as const, ...position };
  register(position, suggestedCallingTitle(details, "en"), suggestedCallingTitle(details, "de"));
}
for (const [position, ...titles] of roleAliases) {
  register(position, ...titles);
}
for (const [organisation, titles] of Object.entries(titleAliases)) {
  for (const [title, ...aliases] of titles) {
    register({ organisation, title }, title, ...aliases);
  }
}
for (const [group, de, deInflected] of classNames) {
  for (const [role, enRole, deRole] of classRoles) {
    const deGroup = role === "specialist" ? deInflected : de;
    register(
      { organisation: youngWomen, group, role },
      `${group} ${enRole}`,
      `${deRole} „${deGroup}“`,
      `${deRole} "${deGroup}"`,
    );
  }
}

function namedClass(group: string, title: string): Position | undefined {
  const enGroup = group.match(/^(.+) (?:presidency|adult leaders)$/i)?.[1];
  const deGroup = group.match(
    /^(?:Klassenpräsidentschaft (?:der |von )?|Erwachsene Führungsverantwortliche der Klasse )(.+)$/i,
  )?.[1];
  const name = enGroup ?? deGroup?.replace(/^[„"]|[“"]$/g, "");
  if (!name || normalized(name) === "young women" || normalized(name) === "jd") return;
  const numbered = /^(?:(?:young women|jd|jungen? damen)[ -])?(?:class |klasse )?(\d+)$/i.exec(name);
  const classGroup = numbered ? `Young Women Class ${numbered[1]}` : name;
  for (const [role, english, german] of classRoles) {
    if (
      (enGroup && normalized(title) === normalized(`${name} ${english}`)) ||
      (deGroup && normalized(title).startsWith(normalized(german) + " "))
    ) {
      return { organisation: youngWomen, role, group: classGroup };
    }
  }
}

const derivedAaronicTitles = new Set(
  [
    "Bishop",
    "Bischof",
    "Bishopric First Counselor",
    "Erster Ratgeber in der Bischofschaft",
    "Bishopric Second Counselor",
    "Zweiter Ratgeber in der Bischofschaft",
    "Priests Quorum President",
    "Präsident des Priesterkollegiums",
  ].map(normalized),
);

export function positionFor(row: PdfRow): Position | null {
  const title = row.title.trim();
  if (title.startsWith("*")) return { organisation: "other", title: title.slice(1).trim() };

  const organisation = organisationByName.get(normalized(row.organisation)) ?? "other";
  if (organisation === aaronic && derivedAaronicTitles.has(normalized(title))) return null;

  const matched =
    byTitle.get(aliasKey(organisation, title)) ??
    (organisation === youngWomen ? namedClass(clean(row.group), title) : undefined);
  const position = matched ? { ...matched } : { organisation, title };
  const groupHeading = clean(row.group)
    .replace(/\s+(?:Room|Raum):.*$/i, "")
    .trim();
  const group = groupByName.get(normalized(groupHeading)) ?? groupHeading;
  const meaningfulGroup =
    (position.role && sharedTitles.get(organisation)?.has(position.role)) ||
    (organisation === "other" && groupByName.has(normalized(groupHeading)));
  if (meaningfulGroup && group && !organisationByName.has(normalized(group))) position.group = group;
  return position;
}

export function positionKey({ organisation, role, quorum, group, title }: Position): string {
  return JSON.stringify([organisation, role ?? "", quorum ?? "", normalized(group), normalized(title)]);
}

export function positionLabel(position: Position): string {
  const { organisation, role, group, title } = position;
  if (organisation === youngWomen && group) {
    const classRole = classRoles.find(([value]) => value === role);
    if (classRole) return `${group} ${classRole[1]}`;
  }
  const label =
    title ||
    callingRole({ kind: "calling", ...position })?.label ||
    organisations.find(({ value }) => value === organisation)?.label ||
    organisation;
  return group && organisation !== "other" ? `${label} (${group})` : label;
}

type Eligibility = [gender: "m" | "f" | "any", minAge: number, maxAge?: number];
const adultMen: Eligibility = ["m", 18];
const adultWomen: Eligibility = ["f", 18];
const youngWomenAges: Eligibility = ["f", 12, 18];

function requirements({ organisation, quorum, group, role = "" }: Position): Eligibility | undefined {
  switch (organisation) {
    case "bishopric":
    case "elders_quorum":
      return adultMen;
    case "relief_society":
      return adultWomen;
    case "aaronic_priesthood_quorums": {
      const ages = youthGroups.find((g) => g.quorum === quorum);
      if (ages && aaronicLeadership.has(role)) return ["m", ages.min, ages.max];
      if (role === "adviser" || role === "specialist") return adultMen;
      return;
    }
    case "young_women": {
      if (!leadership.has(role)) return adultWomen;
      const ages = youthGroups.find((g) => g.name === group);
      return ages ? ["f", ages.min, ages.max] : youngWomenAges;
    }
    case "primary":
      if (leadership.has(role)) return adultWomen;
      return ["teacher", "nursery_leader", "activity_leader"].includes(role) ? ["any", 18] : undefined;
    case "sunday_school":
      return leadership.has(role) ? ["any", 18] : undefined;
  }
}

export function eligible(position: Position, member: Member, today: string, schoolPresident?: string): boolean {
  if (
    schoolPresident &&
    position.organisation === "sunday_school" &&
    position.role !== "president" &&
    leadership.has(position.role ?? "") &&
    member.gender !== schoolPresident
  )
    return false;
  if (member.moved) return false;
  const rule = requirements(position);
  if (!rule) return true;
  if (!member.birth) return false;
  const [gender, min, max = Infinity] = rule;
  const age = Number(today.slice(0, 4)) - Number(member.birth.slice(0, 4));
  return (gender === "any" || member.gender === gender) && age >= min && age <= max;
}

const singleRoles = new Set([
  ...leadership,
  "bishop",
  "adult_president",
  "adult_first_counselor",
  "adult_second_counselor",
  "adult_secretary",
  "first_assistant",
  "second_assistant",
  "ward_clerk",
  "executive_secretary",
  "mission_leader",
]);

export function singleton({ organisation, role }: Position): boolean {
  return Boolean(
    role && (singleRoles.has(role) || (organisation === "temple_and_family_history" && role === "leader")),
  );
}
