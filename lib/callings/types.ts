import type { TaskStateLabelType } from "@/lib/tasks/labels";

export type PdfRow = {
  organisation: string;
  group: string;
  title: string;
  name: string | null;
  sustained: string | null;
};
export type Report = { unit: string; language: "en" | "de"; rows: PdfRow[] };

export type Position = {
  organisation: string;
  role?: string;
  quorum?: string;
  group?: string;
  title?: string;
};

export type Member = {
  id: string;
  first: string;
  last: string;
  gender: string;
  birth: string | null;
  excluded: string[];
  moved: boolean;
};
export type Assignment = {
  position: Position;
  memberId: string | null;
  sustained: string | null;
};
export type Change = {
  id: string;
  position: Position;
  kind: "call" | "release";
  memberId: string;
  replaced: boolean;
  pray: boolean;
  memo: string;
  task: {
    id: string;
    state: string;
    /** Stored English label; render `taskStateLabel(labelType, state, t)` when `labelType` is set. */
    status: string;
    labelType: TaskStateLabelType | null;
    assignee: string | null;
  } | null;
};
export type Variant = { year: number; id: string; name: string; changes: Change[] };
export type Board = {
  revision: number;
  ward: string;
  today: string;
  current: Assignment[];
  members: Member[];
  users: { id: string; name: string }[];
  variants: Variant[];
};

export type PlanStep =
  | {
      action: "plan";
      variantId: string;
      position: Position;
      memberId: string;
      kind: "call" | "release";
      replaceId?: string;
    }
  | { action: "reset"; changeId: string };
export type PlanCommand =
  | { action: "variant"; year: number; name: string; copyId?: string }
  | { action: "deleteVariant"; variantId: string }
  | PlanStep
  /** Applies up to three plan/reset steps atomically, e.g. moving a member by drag and drop. */
  | { action: "batch"; steps: PlanStep[] }
  | { action: "note"; changeId: string; memo: string; pray: boolean }
  | { action: "task"; changeId: string; assigneeId: string; memo: string };
export type Run = (command: PlanCommand) => Promise<boolean>;
export type Status = "pending" | "fulfilled" | "conflict";
export type Command = PlanCommand | { action: "import"; rows: Assignment[] };
