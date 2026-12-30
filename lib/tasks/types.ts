import type { SundayMeetingTaskItemType } from "@/lib/sunday-meetings/types";
import type { TaskDetails } from "./details";
import type { AaronicSustaining } from "./calling-details";

/** Max number of past tasks loaded on the /tasks page. */
export const PAST_LIMIT = 50;

export type TaskTypeConfiguration = {
  aaronicSustaining?: AaronicSustaining;
  /** Default duration in minutes copied onto a new task. `todo` has none. */
  durationMinutes?: number;
  /** Whether the title field is shown for tasks of this type. */
  showTaskTitle: boolean;
};

/** State group classification for lifecycle grouping. */
export type StateGroup = "not_started" | "active" | "closed";

export type TaskState = {
  /** Omitted in seed data; present when loaded from the database. */
  id?: string;
  state: string;
  label: string;
  /** Message key under `taskDefaults.<type>.states` when the label depends on task details. */
  label_key?: string;
  color: string;
  order_index: number;
  state_group: StateGroup;
  /** Calculated on load — progress percentage 0.00–1.00 for active states. */
  progress_percentage: number;
  assign_to_user_id: string | null;
  assign_to_owner: boolean;
  sunday_meeting_item_type: SundayMeetingTaskItemType | null;
};

/** Origin of a resolved task type definition. */
export type TaskTypeSource = "default" | "override" | "custom";

export type TaskType = {
  type: string;
  name: string;
  name_short: string;
  color: string;
  configuration: TaskTypeConfiguration;
  /** Whether new tasks of this type may be created. */
  enabled: boolean;
  /** Whether this definition is automatic, overridden, or database-only. */
  source: TaskTypeSource;
  states: TaskState[];
};

/** Client shape of a task row. */
export type Task = {
  is_starred: boolean;
  id: string;
  ward_id: string;
  type: string;
  state: string;
  details: TaskDetails | null;
  title: string | null;
  description: string | null;
  assigned_user_id: string | null;
  assigned_user_name: string | null;
  owner_user_id: string | null;
  member_id: string | null;
  member_first_name: string | null;
  member_last_name: string | null;
  due_date: string | null;
  hide_until_date: string | null;
  priority: string;
  duration_minutes: number | null;
  completed_at: string | null;
  created_at: string;
};

/** Client shape of a ward user (for assignee and owner autocomplete). */
export type WardUser = {
  id: string;
  name: string;
  email: string;
};

/** Client shape of a ward member (for member autocomplete). */
export type WardMember = {
  exclusionTags: import("@/lib/members/choices").ExclusionTag[];
  id: string;
  first_name: string;
  last_name: string;
  birthYear: number | null;
};
