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
import type { Assignment, Member, PdfRow, Position } from "./types";

const aaronic = "aaronic_priesthood_quorums";
const youngWomen = "young_women";

function clean(value: string) {
  return value
    .normalize("NFC")
    .trim()
    .replace(/\s+/g, " ")
    .replace(/[‐‑‒–—]/g, "-");
}

export function normalized(value = "") {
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
for (const names of [...groupNames, ...classNames]) {
  for (const label of names) groupByName.set(normalized(label), names[0]);
}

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

export function planningPositions(assigned: Assignment[]): Position[] {
  const listed = presets();
  const options = new Map(listed.map((p) => [positionKey(p), p]));
  const repeatable = listed.filter((p) => !p.group && !p.quorum && !singleton(p));
  const groups = new Set<string>();
  for (const { position } of assigned) {
    options.set(positionKey(position), position);
    const { organisation, group } = position;
    if (!group) continue;
    const key = positionKey({ organisation, group });
    if (groups.has(key)) continue;
    groups.add(key);
    for (const role of repeatable) {
      if (role.organisation !== organisation) continue;
      const grouped = { ...role, group };
      options.set(positionKey(grouped), grouped);
    }
  }
  return [...options.values()];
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

function classHeading(heading: string) {
  const en = heading.match(/^(.+) (?:presidency|adult leaders)$/i)?.[1];
  const de = heading.match(
    /^(?:Klassenpräsidentschaft (?:der |von )?|Erwachsene Führungsverantwortliche der Klasse )(.+)$/i,
  )?.[1];
  const name = en ?? de?.replace(/^[„"]|[“"]$/g, "");
  if (!name || ["young women", "jd", "class"].includes(normalized(name))) return;
  const numbered = /^(?:(?:young women|jd|jungen? damen)[ -])?(?:class |klasse )?(\d+)$/i.exec(name);
  const group = numbered ? `Young Women Class ${numbered[1]}` : (groupByName.get(normalized(name)) ?? name);
  return { group, name };
}

const quorumHeadings = [
  ["priests", /priests quorum|priesterkollegium/i],
  ["teachers", /teachers quorum|lehrerkollegium/i],
  ["deacons", /deacons quorum|diakonskollegium/i],
] as const;

function reportGroup(organisation: string, heading: string): Pick<Position, "group" | "quorum"> {
  if (!heading || organisationByName.has(normalized(heading))) return {};
  if (organisation === aaronic) {
    const match = quorumHeadings.find(([, pattern]) => pattern.test(heading));
    if (match) return { quorum: match[0] };
  }
  if (/presidency|präsidentschaft/i.test(heading)) return {};
  return { group: groupByName.get(normalized(heading)) ?? heading };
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

export function derivedAaronicPosition({ organisation, quorum, title }: Position): boolean {
  if (organisation !== aaronic || !title) return false;
  return (
    derivedAaronicTitles.has(normalized(title)) ||
    (quorum === "priests" && /^(?:president|präsident)(?: \((?:bishop|bischof)\))?$/i.test(clean(title)))
  );
}

export function positionFor(row: PdfRow): Position | null {
  const organisation = organisationByName.get(normalized(row.organisation)) ?? "other";
  const heading = clean(row.group)
    .replace(/\s+(?:Room|Raum):.*$/i, "")
    .trim();
  const youthClass = organisation === youngWomen ? classHeading(heading) : undefined;
  const section = youthClass ? { group: youthClass.group } : reportGroup(organisation, heading);
  const raw = row.title.trim();
  const title = raw.replace(/^\*\s*/, "");
  const fallback = { organisation, title, ...section };
  if (derivedAaronicPosition(fallback)) return null;
  if (raw.startsWith("*")) return fallback;
  const matched = byTitle.get(aliasKey(organisation, title));
  if (matched) {
    if (matched.group || matched.quorum || singleton(matched)) return { ...matched };
    return { ...matched, ...section };
  }
  if (youthClass) {
    const role = classRoles.find(
      ([, english, german]) =>
        normalized(title) === normalized(`${youthClass.name} ${english}`) ||
        normalized(title).startsWith(normalized(german) + " "),
    );
    if (role) return { organisation, role: role[0], ...section };
  }
  return fallback;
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
  const section = group ?? (title && quorums.find((q) => q.value === position.quorum)?.label);
  return section ? `${label} (${section})` : label;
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
    case "stake":
      return role ? adultMen : undefined;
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
    role &&
      (singleRoles.has(role) ||
        (organisation === "temple_and_family_history" && role === "leader") ||
        (organisation === "stake" && role === "clerk")),
  );
}
