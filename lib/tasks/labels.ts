import { DEFAULT_TASK_TYPES } from "./defaults";
import type { TaskType } from "./types";

const DEFAULT_NAMES = new Map(DEFAULT_TASK_TYPES.map((type) => [type.type, type.name]));

/** Accepts `useTranslations()`, `getTranslations()` and `createTranslator()` results. */
export type Translator = {
  (key: string): string;
  has?: (key: string) => boolean;
};

/** The parts of a task type that `taskStateLabel` reads. */
export type TaskStateLabelType = Pick<TaskType, "type" | "source" | "states">;

function translate(t: Translator, key: string, stored: string): string {
  if (t.has) return t.has(key) ? t(key) : stored;
  const message = t(key);
  // Without `has`, a missing message comes back as its key (see `englishFallback`).
  return message === key || message.endsWith(`.${key}`) ? stored : message;
}

/**
 * Display name of a task type. Built-in types (`source: "default"`) use
 * `taskDefaults.<type>.name`. Ward overrides whose stored name still equals the
 * built-in English name (for example rows created by a settings change) translate
 * the same way; renamed overrides and custom types keep their stored name.
 *
 * Pass a root translator (`useTranslations()` / `getTranslations()` without a namespace).
 */
export function taskTypeName(type: TaskType, t: Translator): string {
  if (type.source !== "default" && DEFAULT_NAMES.get(type.type) !== type.name) return type.name;
  return translate(t, `taskDefaults.${type.type}.name`, type.name);
}

/**
 * Display label of a task state. Built-in lifecycles use
 * `taskDefaults.<type>.states.<state>`, or the state's `label_key` when its label
 * depends on the task details. That includes the built-in states of an overridden
 * type, because a type override stores only metadata. Lifecycles stored by the ward,
 * states of custom types, and states without a message keep their stored label.
 *
 * Pass a root translator (`useTranslations()` / `getTranslations()` without a namespace).
 */
export function taskStateLabel(type: TaskType | TaskStateLabelType, state: string, t: Translator): string {
  const definition = type.states.find((item) => item.state === state);
  const stored = definition?.label ?? state;
  if (!definition || type.source === "custom") return stored;
  if (definition.id && !definition.label_key) return stored;
  return translate(t, `taskDefaults.${type.type}.states.${definition.label_key ?? state}`, stored);
}
