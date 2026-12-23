import type { withDefaultStateValues } from "./utils";

type DefaultTaskType = Parameters<typeof withDefaultStateValues>[0][number];

const common = {
  name_short: "AP",
  color: "#1d4ed8",
  configuration: { durationMinutes: 30, showTaskTitle: true },
  enabled: true,
  source: "default",
} satisfies Omit<DefaultTaskType, "type" | "name" | "states">;

const interview = {
  state: "todo",
  label: "Interview",
  color: "#475569",
  state_group: "not_started",
  assign_to_user_id: null,
} satisfies DefaultTaskType["states"][number];

const sustain = {
  state: "sustain",
  color: "#7e22ce",
  state_group: "active",
  assign_to_user_id: null,
} satisfies Omit<DefaultTaskType["states"][number], "label">;

const ordination = {
  state: "confer_ordain",
  label: "(Confer &) Ordain",
  color: "#b45309",
  state_group: "active",
  assign_to_user_id: null,
} satisfies DefaultTaskType["states"][number];

const record = {
  state: "record",
  label: "Record in LCR",
  color: "#0f766e",
  state_group: "active",
  assign_to_user_id: null,
} satisfies DefaultTaskType["states"][number];

const done = {
  state: "done",
  label: "Done",
  color: "#15803d",
  state_group: "closed",
  assign_to_user_id: null,
} satisfies DefaultTaskType["states"][number];

export const PRIESTHOOD_TASK_TYPES: DefaultTaskType[] = [
  {
    ...common,
    type: "priesthood_aaronic",
    name: "Aaronic Priesthood",
    states: [
      interview,
      {
        ...sustain,
        label: "Sustain",
      },
      ordination,
      record,
      done,
    ],
  },
  {
    type: "priesthood_melchizedek",
    name: "Melchizedek Priesthood",
    name_short: "MP",
    color: "#6d28d9",
    configuration: { durationMinutes: 30, showTaskTitle: true },
    enabled: true,
    source: "default",
    states: [
      {
        state: "todo",
        label: "Interview",
        color: "#475569",
        state_group: "not_started",
        assign_to_user_id: null,
      },
      {
        state: "stake_interview",
        label: "Stake interview",
        color: "#2563eb",
        state_group: "active",
        assign_to_user_id: null,
      },
      {
        state: "sustain",
        label: "Sustain at stake conference",
        color: "#7e22ce",
        state_group: "active",
        assign_to_user_id: null,
      },
      {
        state: "confer_ordain",
        label: "Confer & Ordain",
        color: "#b45309",
        state_group: "active",
        assign_to_user_id: null,
      },
      {
        state: "report",
        label: "Report ordination to stake",
        color: "#0f766e",
        state_group: "active",
        assign_to_user_id: null,
      },
      {
        state: "done",
        label: "Done",
        color: "#15803d",
        state_group: "closed",
        assign_to_user_id: null,
      },
    ],
  },
];
