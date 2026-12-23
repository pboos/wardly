import type { StateGroup, SustainAudience, TaskTypeConfiguration } from "./types";
import { withDefaultStates, type DefaultTaskState, type DefaultTaskType } from "./utils";

const sustainAudienceLabel: Record<SustainAudience, string> = {
  ward: "Ward",
  quorum: "Quorum",
  stake: "Stake",
};

function step(state: string, label: string, color: string, state_group: StateGroup = "active"): DefaultTaskState {
  return { state, label, color, state_group, assign_to_user_id: null };
}

function sustain(audience: SustainAudience, color: string): DefaultTaskState {
  return {
    ...step("sustain", `Sustain · ${sustainAudienceLabel[audience]}`, color),
    sunday_meeting_item_type: audience === "ward" ? "sustain" : null,
  };
}

const calling = {
  name_short: "C",
  color: "#f59e0b",
  configuration: { durationMinutes: 10, showTaskTitle: true },
  enabled: true,
  source: "default",
} satisfies Omit<DefaultTaskType, "type" | "name" | "states">;

const callingPrep = [
  step("todo", "To do", "#3b82f6", "not_started"),
  step("talk_to_person", "Talk to person", "#0ea5e9"),
];
const callingFinish = [
  step("record", "Record in LCR", "#64748b"),
  step("done", "Done", "#22c55e", "closed"),
];
const informWard = {
  ...step("in_front_of_ward", "Inform ward", "#06b6d4"),
  sunday_meeting_item_type: "priesthood_aaronic_inform",
} satisfies DefaultTaskState;

function callingStates(audience: SustainAudience): DefaultTaskState[] {
  return [
    ...callingPrep,
    sustain(audience, "#06b6d4"),
    ...(audience === "quorum" ? [informWard] : []),
    step("set_apart", "Set apart", "#14b8a6"),
    ...callingFinish,
  ];
}

export const CALLING_RELEASE: DefaultTaskType = {
  ...calling,
  type: "calling_release",
  name: "Calling Release",
  name_short: "CR",
  states: [
    ...callingPrep,
    {
      ...step("in_front_of_ward", "In front of ward", "#06b6d4"),
      sunday_meeting_item_type: "calling_release",
    },
    ...callingFinish,
  ],
};

const priesthood = {
  name_short: "AP",
  color: "#1d4ed8",
  configuration: { durationMinutes: 30, showTaskTitle: true },
  enabled: true,
  source: "default",
} satisfies Omit<DefaultTaskType, "type" | "name" | "states">;

const interview = step("todo", "Interview", "#475569", "not_started");
const ordain = step("confer_ordain", "Confer & Ordain", "#b45309");
const priesthoodDone = step("done", "Done", "#15803d", "closed");

function aaronicStates(audience: SustainAudience, ordination: DefaultTaskState): DefaultTaskState[] {
  return [
    interview,
    sustain(audience, "#7e22ce"),
    ordination,
    step("record", "Record in LCR", "#0f766e"),
    priesthoodDone,
  ];
}

type SustainDefinition = Omit<DefaultTaskType, "states" | "configuration"> & {
  configuration: TaskTypeConfiguration & { sustainBy: SustainAudience };
  createStates: (audience: SustainAudience) => DefaultTaskState[];
};

const sustainDefinitions: SustainDefinition[] = [
  {
    ...calling,
    type: "calling",
    name: "Calling",
    configuration: { ...calling.configuration, sustainBy: "ward" },
    createStates: callingStates,
  },
  {
    ...calling,
    type: "calling_aaronic",
    name: "Calling (Aaronic Priesthood)",
    name_short: "CA",
    configuration: { ...calling.configuration, sustainBy: "quorum" },
    createStates: callingStates,
  },
  {
    ...priesthood,
    type: "priesthood_aaronic",
    name: "Aaronic Priesthood",
    configuration: { ...priesthood.configuration, sustainBy: "ward" },
    createStates: (audience) =>
      aaronicStates(audience, { ...ordain, label: "(Confer &) Ordain" }),
  },
  {
    ...priesthood,
    type: "priesthood_aaronic_adult",
    name: "Aaronic Priesthood (Adult)",
    configuration: { ...priesthood.configuration, sustainBy: "ward" },
    createStates: (audience) => aaronicStates(audience, ordain),
  },
  {
    ...priesthood,
    type: "priesthood_melchizedek",
    name: "Melchizedek Priesthood",
    name_short: "MP",
    color: "#6d28d9",
    configuration: { ...priesthood.configuration, sustainBy: "stake" },
    createStates: (audience) => [
      interview,
      step("stake_interview", "Stake interview", "#2563eb"),
      sustain(audience, "#7e22ce"),
      ordain,
      step("report", "Report ordination to stake", "#0f766e"),
      priesthoodDone,
    ],
  },
];

export const DEFAULT_SUSTAIN_TASK_TYPES = sustainDefinitions.map(({ createStates, ...definition }) => ({
  ...definition,
  states: createStates(definition.configuration.sustainBy),
}));

export function buildSustainStates(type: string, audience: SustainAudience) {
  const definition = sustainDefinitions.find((definition) => definition.type === type);
  return definition && withDefaultStates(definition.createStates(audience));
}
