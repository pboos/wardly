export type CallingDetails = {
  kind: "calling";
  organisation: string;
  role?: string;
  quorum?: string;
  ageGroup?: string;
  /** Set by the server for youth leadership tasks using the sacrament meeting workflow. */
  wardSustaining?: true;
};

export type AaronicSustaining = "quorum" | "ward";
type Audience = "ward" | "quorum" | "age_group";
type Choice = { value: string; label: string };
type Role = Choice & { shortLabel?: string; audience: Audience; announce?: boolean };

export const organisations = [
  { value: "bishopric", label: "Bishopric", color: "var(--org-blue)" },
  { value: "elders_quorum", label: "Elders Quorum", color: "var(--org-green)" },
  { value: "relief_society", label: "Relief Society", color: "var(--org-rose)" },
  { value: "aaronic_priesthood_quorums", label: "Aaronic Priesthood Quorums", color: "var(--org-cyan)" },
  { value: "young_women", label: "Young Women", color: "var(--org-orchid)" },
  { value: "sunday_school", label: "Sunday School", color: "var(--org-violet)" },
  { value: "primary", label: "Primary", color: "var(--org-yellow)" },
  { value: "ward_missionaries", label: "Ward Missionaries", color: "var(--org-orange)" },
  { value: "temple_and_family_history", label: "Temple and Family History", color: "var(--org-teal)" },
  { value: "young_single_adult", label: "Young Single Adult", color: "var(--org-sky)" },
  { value: "other", label: "Other Callings", color: "var(--org-gray)" },
  { value: "stake", label: "Stake", color: "var(--org-stone)" },
] satisfies (Choice & { color: string })[];

export const youthGroups = [
  { quorum: "deacons", name: "Builders of Faith", min: 12, max: 13 },
  { quorum: "teachers", name: "Messengers of Hope", min: 14, max: 15 },
  { quorum: "priests", name: "Gatherers of Light", min: 16, max: 18 },
];

export const quorums = [
  { value: "deacons", label: "Deacons quorum" },
  { value: "teachers", label: "Teachers quorum" },
  { value: "priests", label: "Priests quorum" },
] satisfies Choice[];

const presidency = [
  ["president", "president"],
  ["first_counselor", "first counselor"],
  ["second_counselor", "second counselor"],
];
const secretary = ["secretary", "secretary"];
const adviser = ["adviser", "adviser"];
const specialist = ["specialist", "specialist"];
const teacher = ["teacher", "teacher"];

function roles(
  name: string,
  choices: string[][],
  audience: Audience = "ward",
  announce?: true,
): Role[] {
  return choices.map(([value, title]) => ({
    value,
    label: `${name} ${title}`,
    shortLabel: title[0].toUpperCase() + title.slice(1),
    audience,
    announce,
  }));
}

const rolesByOrganisation = new Map<string, Role[]>([
  ["elders_quorum", [
    ...roles("Elders quorum", presidency),
    ...roles("Elders quorum", [secretary, teacher, ["ministering_secretary", "ministering secretary"]], "quorum"),
  ]],
  ["young_women", [
    ...roles("Young Women class", [...presidency, secretary], "age_group", true),
    ...roles("Young Women", [
      ["adult_president", "president"],
      ["adult_first_counselor", "first counselor"],
      ["adult_second_counselor", "second counselor"],
      ["adult_secretary", "secretary"],
      adviser,
      specialist,
    ]),
  ]],
  ["relief_society", roles("Relief Society", [...presidency, secretary, teacher])],
  ["primary", roles("Primary", [
    ...presidency, secretary, teacher, ["music_leader", "music leader"],
    ["pianist", "pianist"], ["nursery_leader", "nursery leader"],
    ["activity_leader", "activity leader"],
  ])],
  ["sunday_school", roles("Sunday School", [...presidency, secretary, teacher])],
  ["bishopric", [
    { value: "bishop", label: "Bishop", audience: "ward" },
    ...roles("Bishopric", presidency.slice(1)),
    { value: "ward_clerk", label: "Ward clerk", audience: "ward" },
    { value: "executive_secretary", label: "Ward executive secretary", audience: "ward" },
  ]],
  ["ward_missionaries", [
    { value: "mission_leader", label: "Ward mission leader", audience: "ward" },
    { value: "missionary", label: "Ward missionary", audience: "ward" },
  ]],
  ["temple_and_family_history", roles("Ward temple and family history", [
    ["leader", "leader"], ["consultant", "consultant"],
  ])],
  ["young_single_adult", roles("Young single adult", [["leader", "leader"]])],
  ["stake", [
    { value: "president", label: "Stake president", audience: "ward" },
    { value: "first_counselor", label: "Stake presidency first counselor", audience: "ward" },
    { value: "second_counselor", label: "Stake presidency second counselor", audience: "ward" },
    { value: "clerk", label: "Stake clerk", audience: "ward" },
    { value: "executive_secretary", label: "Stake executive secretary", audience: "ward" },
    { value: "high_councilor", label: "High councilor", audience: "ward" },
    { value: "patriarch", label: "Stake patriarch", audience: "ward" },
  ]],
]);

function rolesFor(organisation: string, quorum?: string): Role[] {
  if (organisation !== "aaronic_priesthood_quorums") {
    return rolesByOrganisation.get(organisation) ?? [];
  }

  if (!quorum) return roles("Aaronic Priesthood quorum", [adviser, specialist]);
  const choice = quorums.find(({ value }) => value === quorum);
  if (!choice) return [];

  const youthLeadership = quorum === "priests"
    ? [["first_assistant", "first assistant"], ["second_assistant", "second assistant"], secretary]
    : [...presidency, secretary];

  return [
    ...roles(choice.label, youthLeadership, "quorum", true),
    ...roles(choice.label, [adviser, specialist]),
  ];
}

export function callingRoles(organisation: string, quorum?: string): Choice[] {
  return rolesFor(organisation, quorum).map(({ value, label }) => ({ value, label }));
}

export function callingRole(details: CallingDetails): Role | undefined {
  return rolesFor(details.organisation, details.quorum).find(({ value }) =>
    value === details.role,
  );
}

export function isAaronicLeader(details: CallingDetails): boolean {
  return details.organisation === "aaronic_priesthood_quorums" && callingRole(details)?.audience === "quorum";
}

// An existing leadership task keeps its saved workflow even if a stale editor
// submits a different value. The settings action updates pending tasks directly.
export function withAaronicSustaining(
  details: CallingDetails,
  setting: AaronicSustaining = "quorum",
  previous?: CallingDetails,
): CallingDetails {
  const next = { ...details };
  delete next.wardSustaining;
  const ward = previous && isAaronicLeader(previous) ? previous.wardSustaining : setting === "ward";
  if (ward && isAaronicLeader(next)) next.wardSustaining = true;
  return next;
}

export function callingAudience(details: CallingDetails): Audience {
  if (details.wardSustaining && isAaronicLeader(details)) return "ward";
  return callingRole(details)?.audience ?? (details.organisation === "elders_quorum" ? "quorum" : "ward");
}
