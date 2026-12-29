import en from "../../messages/en.json" with { type: "json" };
import type { UiLocale } from "./locales";

export type Messages = typeof en;

type MessageTree = { [key: string]: string | MessageTree };

const loaders: Record<UiLocale, () => Promise<{ default: unknown }>> = {
  en: () => import("../../messages/en.json", { with: { type: "json" } }),
  de: () => import("../../messages/de.json", { with: { type: "json" } }),
  fr: () => import("../../messages/fr.json", { with: { type: "json" } }),
  it: () => import("../../messages/it.json", { with: { type: "json" } }),
  es: () => import("../../messages/es.json", { with: { type: "json" } }),
  pt: () => import("../../messages/pt.json", { with: { type: "json" } }),
};

// English sits underneath every translation so a key missing at runtime
// (server or client) still renders English instead of the raw key.
function withEnglish(base: MessageTree, overrides: MessageTree): MessageTree {
  const merged: MessageTree = { ...base };
  for (const [key, value] of Object.entries(overrides)) {
    const current = merged[key];
    merged[key] =
      typeof value === "object" && typeof current === "object"
        ? withEnglish(current, value)
        : value;
  }
  return merged;
}

export function mergeWithEnglish(translation: MessageTree): Messages {
  return withEnglish(en as MessageTree, translation) as Messages;
}

export async function loadMessages(locale: UiLocale): Promise<Messages> {
  if (locale === "en") return en;
  return mergeWithEnglish((await loaders[locale]()).default as MessageTree);
}

export function englishFallback(key: string, namespace?: string): string {
  const path = namespace ? `${namespace}.${key}` : key;
  let node: unknown = en;
  for (const part of path.split(".")) {
    if (!node || typeof node !== "object" || !(part in node)) return path;
    node = (node as Record<string, unknown>)[part];
  }
  return typeof node === "string" ? node : path;
}
