import type { Prisma } from "../../generated/prisma/client.ts";
import type { Position } from "../../lib/callings/types.ts";
import { addDays, upcomingSunday } from "../../lib/sunday-meetings/calendar.ts";
import { youthGroups } from "../../lib/tasks/calling-details.ts";

export function fixtureUuid(kind: "member" | "household", key: number): string {
  return `00000000-0000-4000-${kind === "member" ? "8000" : "9000"}-${String(key).padStart(12, "0")}`;
}

type Person = [key: number, first: string, last: string, gender: "m" | "f", age: number, parent?: number];

const people: Person[] = [
  [13, "Jonas", "Frei", "m", 43],
  [14, "David", "Roth", "m", 52],
  [15, "Felix", "Graf", "m", 48],
  [16, "Marco", "Stein", "m", 41],
  [17, "Peter", "Brunner", "m", 59],
  [18, "Luca", "Baumann", "m", 31],
  [19, "Adrian", "Frei", "m", 30],
  [20, "Eva", "Baumann", "f", 40],
  [21, "Jana", "Vogel", "f", 39],
  [22, "Paula", "Winter", "f", 64],
  [23, "Iris", "Graf", "f", 41],
  [24, "Oliver", "Frei", "m", 36],
  [25, "Peter", "Wyss", "m", 54],
  [26, "Thomas", "Gerber", "m", 27],
  [27, "Lea", "Wagner", "f", 45],
  [28, "Emma", "Roth", "f", 41],
  [29, "Maya", "Winter", "f", 32],
  [30, "Clara", "Graf", "f", 41],
  [31, "Sandra", "Hofer", "f", 26],
  [32, "Benjamin", "Graf", "m", 52],
  [33, "Samuel", "Roth", "m", 34],
  [34, "Elias", "Koch", "m", 42],
  [35, "Daniel", "Blum", "m", 39],
  [36, "Julia", "Meier", "f", 35],
  [37, "Michael", "Kunz", "m", 42],
  [38, "Hannah", "Wolf", "f", 54],
  [39, "Lara", "Vogel", "f", 51],
  [40, "Eva", "Koch", "f", 37],
  [41, "Jana", "Blum", "f", 29],
  [42, "Marie", "Frei", "f", 38],
  [43, "Carla", "Zimmer", "f", 44],
  [44, "Mara", "Wolf", "f", 30],
  [45, "Nina", "Keller", "f", 32],
  [46, "Christian", "Frei", "m", 40],
  [47, "Matteo", "Koch", "m", 24],
  [48, "Andreas", "Keller", "m", 51],
  [49, "Sara", "Peter", "f", 26],
  [50, "Lars", "Müller", "m", 24],
  [51, "Tobias", "Lang", "m", 34],
  [52, "Laura", "Huber", "f", 37],
  [53, "Ben", "Roth", "m", 17, 14],
  [54, "Samuel", "Wagner", "m", 15, 27],
  [55, "Tim", "Graf", "m", 13, 15],
  [56, "Sofia", "Meier", "f", 17, 36],
  [57, "Sara", "Keller", "f", 15, 48],
  [58, "Ada", "Roth", "f", 13, 28],
  [59, "Liam", "Koch", "m", 11, 34],
  [60, "Amelia", "Frei", "f", 13, 13],
  [61, "Lina", "Frei", "f", 17, 13],
  [62, "Noel", "Kunz", "m", 15, 37],
];

type Seat = [Position] | [Position, memberKey: number, weeks: number];

const aaronic = "aaronic_priesthood_quorums";
const [builders, messengers, gatherers] = youthGroups;
const roster: Seat[] = [
  [{ organisation: "bishopric", role: "bishop" }, 1, 187],
  [{ organisation: "bishopric", role: "first_counselor" }, 3, 187],
  [{ organisation: "bishopric", role: "second_counselor" }, 13, 71],
  [{ organisation: "bishopric", role: "ward_clerk" }, 15, 127],
  [{ organisation: "bishopric", role: "executive_secretary" }, 14, 270],
  [{ organisation: "bishopric", title: "Assistant ward clerk" }],

  [{ organisation: "elders_quorum", role: "president" }, 5, 223],
  [{ organisation: "elders_quorum", role: "first_counselor" }, 16, 187],
  [{ organisation: "elders_quorum", role: "second_counselor" }, 17, 42],
  [{ organisation: "elders_quorum", role: "secretary" }, 18, 80],
  [{ organisation: "elders_quorum", group: "Teachers", role: "teacher" }, 19, 118],
  [{ organisation: "elders_quorum", group: "Teachers", role: "teacher" }],

  [{ organisation: "relief_society", role: "president" }, 2, 187],
  [{ organisation: "relief_society", role: "first_counselor" }, 20, 61],
  [{ organisation: "relief_society", role: "second_counselor" }, 4, 187],
  [{ organisation: "relief_society", role: "secretary" }, 21, 46],
  [{ organisation: "relief_society", group: "Teachers", role: "teacher" }, 6, 265],
  [{ organisation: "relief_society", group: "Teachers", role: "teacher" }, 22, 31],
  [{ organisation: "relief_society", group: "Activities", title: "Activities coordinator" }, 23, 115],
  [{ organisation: "relief_society", group: "Activities", title: "Committee member" }],

  [{ organisation: aaronic, quorum: "priests", role: "first_assistant" }, 53, 39],
  [{ organisation: aaronic, quorum: "priests", role: "second_assistant" }],
  [{ organisation: aaronic, quorum: "priests", role: "secretary" }],
  [{ organisation: aaronic, quorum: "priests", role: "adviser" }, 24, 218],
  [{ organisation: aaronic, quorum: "teachers", role: "president" }, 54, 39],
  [{ organisation: aaronic, quorum: "teachers", role: "first_counselor" }],
  [{ organisation: aaronic, quorum: "teachers", role: "adviser" }, 25, 271],
  [{ organisation: aaronic, quorum: "deacons", role: "president" }, 55, 44],
  [{ organisation: aaronic, quorum: "deacons", role: "first_counselor" }],
  [{ organisation: aaronic, quorum: "deacons", role: "adviser" }, 26, 327],

  [{ organisation: "young_women", role: "adult_president" }, 6, 62],
  [{ organisation: "young_women", role: "adult_first_counselor" }, 27, 62],
  [{ organisation: "young_women", role: "adult_second_counselor" }, 28, 62],
  [{ organisation: "young_women", role: "adult_secretary" }, 29, 174],
  [{ organisation: "young_women", group: gatherers.name, role: "president" }, 56, 36],
  [{ organisation: "young_women", group: gatherers.name, role: "first_counselor" }, 61, 16],
  [{ organisation: "young_women", group: gatherers.name, role: "second_counselor" }],
  [{ organisation: "young_women", group: gatherers.name, role: "adviser" }, 30, 130],
  [{ organisation: "young_women", group: messengers.name, role: "president" }, 57, 27],
  [{ organisation: "young_women", group: messengers.name, role: "first_counselor" }],
  [{ organisation: "young_women", group: messengers.name, role: "adviser" }, 31, 166],
  [{ organisation: "young_women", group: builders.name, role: "president" }, 58, 39],
  [{ organisation: "young_women", group: builders.name, role: "first_counselor" }],

  [{ organisation: "sunday_school", role: "president" }, 32, 289],
  [{ organisation: "sunday_school", role: "first_counselor" }, 33, 118],
  [{ organisation: "sunday_school", role: "second_counselor" }, 34, 85],
  [{ organisation: "sunday_school", role: "secretary" }],
  [{ organisation: "sunday_school", group: "Gospel Doctrine", role: "teacher" }, 35, 117],
  [{ organisation: "sunday_school", group: "Course 14", role: "teacher" }, 36, 45],
  [{ organisation: "sunday_school", group: "Course 14", role: "teacher" }, 37, 145],
  [{ organisation: "sunday_school", group: "Course 12", role: "teacher" }, 38, 14],

  [{ organisation: "primary", role: "president" }, 39, 88],
  [{ organisation: "primary", role: "first_counselor" }, 40, 88],
  [{ organisation: "primary", role: "second_counselor" }, 41, 38],
  [{ organisation: "primary", role: "secretary" }, 42, 111],
  [{ organisation: "primary", group: "Music", role: "music_leader" }, 43, 279],
  [{ organisation: "primary", group: "Music", role: "pianist" }, 44, 66],
  [{ organisation: "primary", group: "Sunbeams", role: "teacher" }, 45, 49],
  [{ organisation: "primary", group: "Sunbeams", role: "teacher" }],

  [{ organisation: "ward_missionaries", role: "mission_leader" }, 46, 28],
  [{ organisation: "ward_missionaries", role: "missionary" }, 47, 122],
  [{ organisation: "ward_missionaries", role: "missionary" }],
  [{ organisation: "temple_and_family_history", role: "leader" }, 48, 213],
  [{ organisation: "temple_and_family_history", role: "consultant" }, 12, 279],
  [{ organisation: "temple_and_family_history", role: "consultant" }],
  [{ organisation: "young_single_adult", role: "leader" }, 49, 110],
  [{ organisation: "young_single_adult", role: "leader" }, 50, 81],
  [{ organisation: "other", group: "Music", title: "Organist" }, 44, 180],
  [{ organisation: "other", group: "Facilities", title: "Cleaning coordinator" }],
  [{ organisation: "stake", role: "high_councilor" }, 51, 96],
  [{ organisation: "stake", title: "Stake Relief Society first counselor" }, 52, 58],
];

export async function seedCallings(tx: Prisma.TransactionClient, wardId: string, today: string) {
  const year = Number(today.slice(0, 4));
  await tx.member.createMany({
    data: people.map(([key, first_name, last_name, gender, age, parent]) => ({
      ward_id: wardId,
      external_uuid: fixtureUuid("member", key),
      external_household_uuid: fixtureUuid("household", parent ?? key),
      external_household_role: parent ? "CHILD" : "HEAD",
      first_name,
      last_name,
      gender,
      birth_date: addDays(`${year - age}-01-01`, (key * 43) % 365),
      is_baptized: true,
    })),
  });
  const members = await tx.member.findMany({
    where: { ward_id: wardId, is_moved_out: false },
    select: { id: true, external_uuid: true },
  });
  const ids = new Map(members.map(m => [m.external_uuid, m.id]));
  const sunday = upcomingSunday(today);
  await tx.current_calling.createMany({
    data: roster.map(([position, key, weeks]) => {
      const memberId = key === undefined ? null : ids.get(fixtureUuid("member", key));
      return {
        ward_id: wardId,
        position: JSON.stringify(position),
        member_id: memberId ?? null,
        sustained: memberId && weeks ? addDays(sunday, -7 * weeks) : null,
      };
    }),
  });
  await tx.ward.update({ where: { id: wardId }, data: { callings_revision: 1 } });
}
