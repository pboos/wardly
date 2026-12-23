import {
  suggestOffice,
  validateTaskDetails,
  type AaronicDetails,
  type CallingDetails,
  type TaskDetails,
  type WelcomeDetails,
} from "@/lib/tasks/details";

export const AARONIC_QUORUMS = "aaronic_priesthood_quorums";

export const welcomeReasons = [
  { value: "moved_in", label: "Moved into the ward" },
  { value: "recent_convert", label: "Recent convert" },
] as const;

export type AaronicDetailsDraft = Omit<AaronicDetails, "office" | "ordinationYear" | "firstConferral"> & {
  office: AaronicDetails["office"] | "";
  ordinationYear: string;
  firstConferral: boolean | null;
};

export type TaskDetailsDraft =
  | CallingDetails
  | AaronicDetailsDraft
  | (Omit<WelcomeDetails, "reason"> & { reason: WelcomeDetails["reason"] | "" });

export function hasTaskDetails(type: string): type is TaskDetails["kind"] {
  return type === "calling" || type === "priesthood_aaronic" || type === "member_welcome";
}

export function taskDetailsFromDraft(
  draft: TaskDetailsDraft,
  birthYear: number | null,
): TaskDetails | null {
  if (draft.kind === "priesthood_aaronic" && !/^\d{4}$/.test(draft.ordinationYear)) return null;
  try {
    const details = draft.kind === "priesthood_aaronic"
      ? {
          ...draft,
          ordinationYear: Number(draft.ordinationYear),
          firstConferral: draft.office === "deacon" ? true : draft.firstConferral,
        }
      : draft;
    return validateTaskDetails(draft.kind, details, birthYear);
  } catch {
    return null;
  }
}

export function makeTaskDetailsDraft(
  kind: TaskDetails["kind"],
  year: number,
  birthYear: number | null,
  details?: TaskDetails | null,
): TaskDetailsDraft {
  if (kind === "priesthood_aaronic") {
    if (details?.kind === kind) return { ...details, ordinationYear: String(details.ordinationYear) };
    return {
      kind,
      ordinationYear: String(year),
      office: suggestOffice(birthYear, year) ?? "",
      firstConferral: null,
    };
  }
  if (kind === "calling") {
    return details?.kind === kind ? details : { kind, organisation: "", role: "" };
  }
  return details?.kind === kind ? details : { kind, reason: "" };
}

export function changeOrdinationYear(
  draft: AaronicDetailsDraft,
  year: string,
  birthYear: number | null,
): AaronicDetailsDraft {
  const office = birthYear === null ? draft.office : suggestOffice(birthYear, Number(year)) ?? "";
  return {
    ...draft,
    ordinationYear: year,
    office,
    firstConferral: office === "deacon" || draft.office === "deacon" ? null : draft.firstConferral,
  };
}
