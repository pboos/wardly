import { BUSINESS_TASK_TYPES } from "./business-defaults";
import { PRIESTHOOD_TASK_TYPES } from "./priesthood-defaults";
import type { TaskType, TaskTypeConfiguration } from "./types";
import { withDefaultStateValues } from "./utils";

/**
 * Automatic task types available to every ward. A matching `task_type` row
 * can override their metadata and lifecycle without duplicating this data.
 */
export const DEFAULT_TASK_TYPES: TaskType[] = withDefaultStateValues([
  {
    type: "todo",
    name: "Task",
    name_short: "T",
    color: "#71717a",
    configuration: { showTaskTitle: true },
    enabled: true,
    source: "default",
    states: [
      {
        state: "todo",
        label: "To do",
        color: "#3b82f6",
        state_group: "not_started",
        assign_to_user_id: null,
      },
      {
        state: "done",
        label: "Done",
        color: "#22c55e",
        state_group: "closed",
        assign_to_user_id: null,
      },
    ],
  },
  {
    type: "temple_recommend",
    name: "Temple recommend",
    name_short: "T",
    color: "#6366f1",
    configuration: { durationMinutes: 30, showTaskTitle: false },
    enabled: true,
    source: "default",
    states: [
      {
        state: "todo",
        label: "Interview",
        color: "#3b82f6",
        state_group: "not_started",
        assign_to_user_id: null,
      },
      {
        state: "organize_stake",
        label: "Organize stake",
        color: "#f59e0b",
        state_group: "active",
        assign_to_user_id: null,
      },
      {
        state: "stake_interview",
        label: "Stake interview",
        color: "#f97316",
        state_group: "active",
        assign_to_user_id: null,
      },
      {
        state: "print_handout",
        label: "Print handout",
        color: "#a855f7",
        state_group: "active",
        assign_to_user_id: null,
      },
      {
        state: "done",
        label: "Done",
        color: "#22c55e",
        state_group: "closed",
        assign_to_user_id: null,
      },
    ],
  },
  {
    type: "temple_recommend_limited",
    name: "Temple recommend (limited)",
    name_short: "TL",
    color: "#818cf8",
    configuration: { durationMinutes: 30, showTaskTitle: false },
    enabled: true,
    source: "default",
    states: [
      {
        state: "todo",
        label: "Interview",
        color: "#3b82f6",
        state_group: "not_started",
        assign_to_user_id: null,
      },
      {
        state: "print_handout",
        label: "Print handout",
        color: "#a855f7",
        state_group: "active",
        assign_to_user_id: null,
      },
      {
        state: "done",
        label: "Done",
        color: "#22c55e",
        state_group: "closed",
        assign_to_user_id: null,
      },
    ],
  },
  {
    type: "temple_endowment_living",
    name: "Temple endowment (living)",
    name_short: "TE",
    color: "#7c3aed",
    configuration: { durationMinutes: 30, showTaskTitle: false },
    enabled: true,
    source: "default",
    states: [
      {
        state: "todo",
        label: "Bishop interview",
        color: "#3b82f6",
        state_group: "not_started",
        assign_to_user_id: null,
      },
      {
        state: "submit_to_stake",
        label: "Submit to stake",
        color: "#f59e0b",
        state_group: "active",
        assign_to_user_id: null,
      },
      {
        state: "stake_interview",
        label: "Stake interview",
        color: "#f97316",
        state_group: "active",
        assign_to_user_id: null,
      },
      {
        state: "submitted_to_temple",
        label: "Submitted to temple",
        color: "#a855f7",
        state_group: "active",
        assign_to_user_id: null,
      },
      {
        state: "done",
        label: "Done",
        color: "#22c55e",
        state_group: "closed",
        assign_to_user_id: null,
      },
    ],
  },
  {
    type: "temple_sealing_living",
    name: "Temple sealing (living)",
    name_short: "TS",
    color: "#9333ea",
    configuration: { durationMinutes: 30, showTaskTitle: true },
    enabled: true,
    source: "default",
    states: [
      {
        state: "todo",
        label: "Bishop interview",
        color: "#3b82f6",
        state_group: "not_started",
        assign_to_user_id: null,
      },
      {
        state: "submit_to_stake",
        label: "Submit to stake",
        color: "#f59e0b",
        state_group: "active",
        assign_to_user_id: null,
      },
      {
        state: "stake_interview",
        label: "Stake interview",
        color: "#f97316",
        state_group: "active",
        assign_to_user_id: null,
      },
      {
        state: "submitted_to_temple",
        label: "Submitted to temple",
        color: "#a855f7",
        state_group: "active",
        assign_to_user_id: null,
      },
      {
        state: "done",
        label: "Done",
        color: "#22c55e",
        state_group: "closed",
        assign_to_user_id: null,
      },
    ],
  },
  {
    type: "patriarchal_blessing_recommend",
    name: "Patriarchal blessing recommend",
    name_short: "PB",
    color: "#0d9488",
    configuration: { durationMinutes: 15, showTaskTitle: false },
    enabled: true,
    source: "default",
    states: [
      {
        state: "todo",
        label: "Bishop interview",
        color: "#3b82f6",
        state_group: "not_started",
        assign_to_user_id: null,
      },
      {
        state: "submit_in_system",
        label: "Submit in system",
        color: "#f59e0b",
        state_group: "active",
        assign_to_user_id: null,
      },
      {
        state: "patriarchal_blessing",
        label: "Patriarchal blessing",
        color: "#a855f7",
        state_group: "active",
        assign_to_user_id: null,
      },
      {
        state: "done",
        label: "Done",
        color: "#22c55e",
        state_group: "closed",
        assign_to_user_id: null,
      },
    ],
  },
  {
    type: "child_baptism",
    name: "Child baptism",
    name_short: "CB",
    color: "#0284c7",
    configuration: { durationMinutes: 30, showTaskTitle: false },
    enabled: true,
    source: "default",
    states: [
      {
        state: "todo",
        label: "Interview",
        color: "#3b82f6",
        state_group: "not_started",
        assign_to_user_id: null,
      },
      {
        state: "baptism_confirmation",
        label: "Baptism & confirmation",
        color: "#0ea5e9",
        state_group: "active",
        assign_to_user_id: null,
      },
      {
        state: "in_front_of_ward",
        label: "In front of ward",
        color: "#06b6d4",
        state_group: "active",
        assign_to_user_id: null,
        sunday_meeting_item_type: "member_welcome",
      },
      {
        state: "record",
        label: "Record in LCR",
        color: "#0f766e",
        state_group: "active",
        assign_to_user_id: null,
      },
      {
        state: "certificate",
        label: "Certificate",
        color: "#64748b",
        state_group: "active",
        assign_to_user_id: null,
      },
      {
        state: "done",
        label: "Done",
        color: "#22c55e",
        state_group: "closed",
        assign_to_user_id: null,
      },
    ],
  },
  {
    type: "child_naming_blessing",
    name: "Naming and blessing a child",
    name_short: "NB",
    color: "#db2777",
    configuration: { durationMinutes: 10, showTaskTitle: false },
    enabled: true,
    source: "default",
    states: [
      {
        state: "todo",
        label: "Prepare child record form",
        color: "#3b82f6",
        state_group: "not_started",
        assign_to_user_id: null,
      },
      {
        state: "blessing",
        label: "Blessing",
        color: "#a855f7",
        state_group: "active",
        assign_to_user_id: null,
        sunday_meeting_item_type: "child_naming_blessing",
      },
      {
        state: "create_membership_record",
        label: "Create membership record",
        color: "#0f766e",
        state_group: "active",
        assign_to_user_id: null,
      },
      {
        state: "done",
        label: "Done",
        color: "#22c55e",
        state_group: "closed",
        assign_to_user_id: null,
      },
    ],
  },
  {
    type: "missionary_recommendation",
    name: "Missionary recommendation",
    name_short: "MR",
    color: "#16a34a",
    configuration: { durationMinutes: 45, showTaskTitle: false },
    enabled: true,
    source: "default",
    states: [
      {
        state: "todo",
        label: "Candidate preparation",
        color: "#3b82f6",
        state_group: "not_started",
        assign_to_user_id: null,
      },
      {
        state: "bishop_interview",
        label: "Bishop interview",
        color: "#0ea5e9",
        state_group: "active",
        assign_to_user_id: null,
      },
      {
        state: "submit_to_stake",
        label: "Submit to stake",
        color: "#f59e0b",
        state_group: "active",
        assign_to_user_id: null,
      },
      {
        state: "stake_interview",
        label: "Stake interview",
        color: "#f97316",
        state_group: "active",
        assign_to_user_id: null,
      },
      {
        state: "confirm_submitted_by_stake",
        label: "Confirm submitted by stake",
        color: "#a855f7",
        state_group: "active",
        assign_to_user_id: null,
      },
      {
        state: "done",
        label: "Done",
        color: "#22c55e",
        state_group: "closed",
        assign_to_user_id: null,
      },
    ],
  },
  {
    type: "youth_interview",
    name: "Youth interview",
    name_short: "Y",
    color: "#22c55e",
    configuration: { durationMinutes: 15, showTaskTitle: false },
    enabled: true,
    source: "default",
    states: [
      {
        state: "todo",
        label: "Interview",
        color: "#3b82f6",
        state_group: "not_started",
        assign_to_user_id: null,
      },
      {
        state: "done",
        label: "Done",
        color: "#22c55e",
        state_group: "closed",
        assign_to_user_id: null,
      },
    ],
  },
  ...BUSINESS_TASK_TYPES,
  ...PRIESTHOOD_TASK_TYPES,
  {
    type: "check_in",
    name: "Check-in",
    name_short: "CI",
    color: "#14b8a6",
    configuration: { durationMinutes: 15, showTaskTitle: true },
    enabled: true,
    source: "default",
    states: [
      {
        state: "todo",
        label: "To do",
        color: "#3b82f6",
        state_group: "not_started",
        assign_to_user_id: null,
      },
      {
        state: "done",
        label: "Done",
        color: "#22c55e",
        state_group: "closed",
        assign_to_user_id: null,
      },
    ],
  },
]);

/** Parse a `task_type.configuration` JSON string into a typed configuration. */
export function parseConfiguration(
  json: string | null | undefined,
  fallback: TaskTypeConfiguration = { showTaskTitle: true },
): TaskTypeConfiguration {
  try {
    const parsed: unknown = JSON.parse(json ?? "{}");
    if (!parsed || typeof parsed !== "object") return { ...fallback };

    const configuration = parsed as Record<string, unknown>;
    return {
      ...(configuration.aaronicSustaining === "ward" || configuration.aaronicSustaining === "quorum"
        ? { aaronicSustaining: configuration.aaronicSustaining } : {}),
      durationMinutes:
        typeof configuration.durationMinutes === "number"
          ? configuration.durationMinutes
          : fallback.durationMinutes,
      showTaskTitle:
        typeof configuration.showTaskTitle === "boolean"
          ? configuration.showTaskTitle
          : fallback.showTaskTitle,
    };
  } catch {
    return { ...fallback };
  }
}
