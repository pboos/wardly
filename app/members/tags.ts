export const TAG_COLORS = [
  "gray",
  "blue",
  "green",
  "amber",
  "purple",
  "rose",
] as const;
export type TagColor = (typeof TAG_COLORS)[number];
export type MemberTag = {
  id: string;
  name: string;
  color: string;
  memberCount: number;
  isDefaultExcluded: boolean;
};

export type TagErrorKey = "invalidTag" | "nameLength" | "invalidColor";

/** Invalid tag input; actions translate `key` via `members.errors`. */
export class TagInputError extends Error {
  readonly key: TagErrorKey;

  constructor(key: TagErrorKey) {
    super(key);
    this.name = "TagInputError";
    this.key = key;
  }
}

export function validateTag(name: string, color: string) {
  if (typeof name !== "string" || typeof color !== "string")
    throw new TagInputError("invalidTag");
  const trimmed = name.trim().replace(/\s+/g, " ");
  if (!trimmed || trimmed.length > 40) throw new TagInputError("nameLength");
  if (!TAG_COLORS.includes(color as TagColor))
    throw new TagInputError("invalidColor");
  return { name: trimmed, normalized_name: trimmed.toLowerCase(), color };
}

export function matchesTags(
  ids: string[],
  included: string[],
  excluded: string[],
) {
  return (
    included.every((id) => ids.includes(id)) &&
    excluded.every((id) => !ids.includes(id))
  );
}

/** Overrides are page-local; untouched tags continue to follow refreshed defaults. */
export function excludedTagIds(
  tags: Pick<MemberTag, "id" | "isDefaultExcluded">[],
  overrides: Record<string, boolean>,
) {
  return tags
    .filter((tag) => overrides[tag.id] ?? tag.isDefaultExcluded)
    .map((tag) => tag.id);
}
