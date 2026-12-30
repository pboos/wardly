import {
  callingAudience,
  callingRole,
  isAaronicLeader,
  organisations,
  quorums,
  youthGroups,
  type CallingDetails,
} from "./calling-details";
import type { TaskState, TaskType } from "./types";
import { withProgress } from "./utils";

export { callingAudience, callingRoles, organisations, quorums } from "./calling-details";
export type { CallingDetails } from "./calling-details";

export type AaronicDetails = {
  kind: "priesthood_aaronic";
  office: "deacon" | "teacher" | "priest";
  ordinationYear: number;
  firstConferral: boolean;
};

export type WelcomeDetails = {
  kind: "member_welcome";
  reason: "moved_in" | "recent_convert";
};

export type TaskDetails = CallingDetails | AaronicDetails | WelcomeDetails;

const minimumAge: Record<AaronicDetails["office"], number> = {
  deacon: 12,
  teacher: 14,
  priest: 16,
};

export const offices = [
  { value: "deacon", label: "Deacon" },
  { value: "teacher", label: "Teacher" },
  { value: "priest", label: "Priest" },
] satisfies { value: AaronicDetails["office"]; label: string }[];

export function memberBirthYear(date: string | null) {
  return date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? Number(date.slice(0, 4)) : null;
}

export function ordinationIneligible(details: TaskDetails | null, birthYear: number | null) {
  return details?.kind === "priesthood_aaronic" && birthYear !== null &&
    details.ordinationYear - birthYear < minimumAge[details.office];
}

export function eligibleOffices(birthYear: number | null, year: number) {
  return offices.filter(({ value }) => birthYear === null || year - birthYear >= minimumAge[value]);
}

export function suggestOffice(
  birthYear: number | null,
  year: number,
): AaronicDetails["office"] | null {
  if (birthYear === null || !Number.isInteger(birthYear) || !Number.isInteger(year)) {
    return null;
  }
  return eligibleOffices(birthYear, year).at(-1)?.value ?? null;
}

function readTaskDetails(type: string, value: unknown): TaskDetails | null {
  if (!value || typeof value !== "object") return null;
  const details = value as Record<string, unknown>;
  if (details.kind !== (type === "calling_release" ? "calling" : type)) return null;

  switch (details.kind) {
    case "calling": {
      const { organisation, role, quorum } = details;
      if (typeof organisation !== "string" || !organisations.some(o => o.value === organisation)) return null;
      const calling: CallingDetails = { kind: details.kind, organisation };
      if (quorum !== undefined && quorum !== "") {
        if (organisation !== "aaronic_priesthood_quorums" ||
            typeof quorum !== "string" || !quorums.some(q => q.value === quorum)) return null;
        calling.quorum = quorum;
      }
      // Older tasks used an explicit "other" role for manual titles.
      if (role !== undefined && role !== "" && role !== "other") {
        if (typeof role !== "string") return null;
        calling.role = role;
        if (!callingRole(calling)) return null;
      }
      if (details.ageGroup !== undefined) {
        if (organisation !== "young_women" || typeof details.ageGroup !== "string" ||
          !youthGroups.some(g => g.name === details.ageGroup) || calling.role?.startsWith("adult_")) return null;
        calling.ageGroup = details.ageGroup;
      }
      if (details.wardSustaining === true && isAaronicLeader(calling)) calling.wardSustaining = true;
      return calling;
    }
    case "priesthood_aaronic": {
      const office = offices.find(({ value }) => value === details.office)?.value;
      const { ordinationYear, firstConferral } = details;
      if (!office || typeof ordinationYear !== "number" || !Number.isSafeInteger(ordinationYear) || ordinationYear < 1000 || ordinationYear > 9999) {
        return null;
      }
      if (typeof firstConferral !== "boolean" && (office !== "deacon" || firstConferral !== undefined)) {
        return null;
      }
      return { kind: details.kind, office, ordinationYear, firstConferral: office === "deacon" || firstConferral === true };
    }
    case "member_welcome": {
      const { reason } = details;
      return reason === "moved_in" || reason === "recent_convert" ? { kind: details.kind, reason } : null;
    }
    default:
      return null;
  }
}

export function parseTaskDetails(type: string, raw: string | null): TaskDetails | null {
  if (!raw) return null;
  try {
    return readTaskDetails(type, JSON.parse(raw));
  } catch {
    return null;
  }
}

export function validateTaskDetails(
  type: string,
  value: unknown,
  birthYear: number | null,
): TaskDetails | null {
  if (type === "calling_release" && value != null) {
    const details = readTaskDetails(type, value);
    if (details?.kind !== "calling") throw new Error("Choose a valid calling to release.");
    return details;
  }
  if (type !== "calling" && type !== "priesthood_aaronic" && type !== "member_welcome") {
    return null;
  }

  const details = readTaskDetails(type, value);
  if (!details) {
    if (type === "calling") throw new Error("Choose a valid organisation and check any selected quorum or role.");
    if (type === "member_welcome") throw new Error("Choose why the member is being welcomed.");
    throw new Error("Choose the office and ordination year, and confirm whether to confer the Aaronic Priesthood.");
  }

  if (details.kind === "priesthood_aaronic" && ordinationIneligible(details, birthYear)) {
    throw new Error(`The member must turn ${minimumAge[details.office]} by the end of the ordination year for this office.`);
  }

  return details;
}

function resolveCalling(base: TaskType, details: CallingDetails | null): TaskState[] {
  const role = details && callingRole(details);
  const audience = details ? callingAudience(details) : "ward";
  const quorumLabel = quorums.find(({ value }) => value === details?.quorum)?.label.toLowerCase();

  return base.states
    .filter((state) => {
      const youthAnnouncement = !state.id && state.sunday_meeting_item_type === "priesthood_aaronic_inform";
      return !youthAnnouncement || (role?.announce && audience !== "ward");
    })
    .map((state) => {
      if (!details) return state;
      if (state.state === "sustain") {
        if (audience === "ward") {
          return { ...state, sunday_meeting_item_type: "sustain" };
        }
        const label = audience === "age_group"
          ? "Sustain in age group"
          : `Sustain in ${quorumLabel ?? "elders quorum"}`;
        const label_key = audience === "age_group"
          ? "sustain_age_group"
          : `sustain_${quorumLabel ? `${details.quorum}_quorum` : "elders_quorum"}`;
        return { ...state, label, label_key, sunday_meeting_item_type: null };
      }
      if (audience !== "ward" && state.sunday_meeting_item_type === "sustain") {
        return { ...state, sunday_meeting_item_type: null };
      }
      return state;
    });
}

function resolveAaronic(base: TaskType, details: AaronicDetails | null): TaskState[] {
  const states = base.states
    .filter((state) => !details || state.state !== "in_front_of_ward" || state.sunday_meeting_item_type === "sustain")
    .map((state): TaskState => {
      if (details && state.sunday_meeting_item_type === "sustain") return state;
      if (state.state === "sustain" && details) {
        return {
          ...state,
          label: "Sustain in sacrament meeting",
          label_key: "sustain_sacrament_meeting",
          sunday_meeting_item_type: "sustain",
        };
      }
      if (state.state === "confer_ordain" && details) {
        return details.firstConferral
          ? { ...state, label: "Confer & Ordain", label_key: "confer_ordain_first", sunday_meeting_item_type: null }
          : { ...state, label: "Ordain", label_key: "ordain", sunday_meeting_item_type: null };
      }
      return { ...state, sunday_meeting_item_type: null };
    });

  if (!details && !states.some((state) => state.id)) {
    const record = states.findIndex((state) => state.state === "record");
    if (record >= 0 && !states.some((state) => state.state === "in_front_of_ward")) {
      states.splice(record + 1, 0, {
        ...states[record],
        state: "in_front_of_ward",
        label: "Review previous announcement",
        color: "#7e22ce",
        assign_to_owner: false,
        assign_to_user_id: null,
      });
    }
  }

  return states;
}

export function resolveTaskType(base: TaskType, details: TaskDetails | null): TaskType {
  let states: TaskState[];
  switch (base.type) {
    case "calling":
      states = resolveCalling(base, details?.kind === base.type ? details : null);
      break;
    case "priesthood_aaronic":
      states = resolveAaronic(base, details?.kind === base.type ? details : null);
      break;
    case "member_welcome":
      states = base.states.map((state) => {
        const sunday_meeting_item_type = state.state === "welcome" ? "member_welcome" : null;
        if (state.state === "todo" && !state.id && details?.kind === "member_welcome") {
          return details.reason === "moved_in"
            ? { ...state, label: "Obtain membership record", label_key: "todo_moved_in", sunday_meeting_item_type }
            : { ...state, label: "Verify baptism and confirmation", label_key: "todo_recent_convert", sunday_meeting_item_type };
        }
        return { ...state, sunday_meeting_item_type };
      });
      break;
    default:
      return base;
  }
  return { ...base, states: withProgress(states.map((state, order_index) => ({ ...state, order_index }))) };
}
