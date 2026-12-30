import { MAX_SYNC_BYTES, MAX_SYNC_ROWS } from "./limits";

export type IncomingMember = {
  externalUuid: string;
  externalHouseholdUuid?: string | null;
  externalHouseholdRole?: string | null;
  firstName: string;
  lastName: string;
  gender: "m" | "f";
  birthDate: string | null;
  email?: string | null;
  isBaptized?: boolean;
};
export type ExistingMember = {
  id: string;
  external_uuid: string | null;
  external_household_uuid: string | null;
  external_household_role: string | null;
  first_name: string;
  last_name: string;
  gender: string;
  birth_date: string | null;
  email: string | null;
  is_baptized: boolean;
  is_moved_out: boolean;
};
export type FieldChanges = Record<
  string,
  {
    from: string | boolean | null;
    to: string | boolean | null;
  }
>;
export type SyncDiff = {
  new: IncomingMember[];
  moved: ExistingMember[];
  updated: {
    existing: ExistingMember;
    incoming: IncomingMember;
    changes: FieldChanges;
    reactivate: boolean;
  }[];
  unchanged: { id: string; first_name: string; last_name: string }[];
};
export type ResolvedPlan = {
  inserts: IncomingMember[];
  moves: string[];
  updates: (IncomingMember & { id: string; reactivate: boolean })[];
};

export type SyncErrorKey =
  | "tooLarge"
  | "invalidJson"
  | "notArray"
  | "empty"
  | "tooManyRows"
  | "rowNotObject"
  | "externalUuidRequired"
  | "duplicateExternalUuid"
  | "namesRequired"
  | "stringOrNull"
  | "isBaptizedInvalid"
  | "genderInvalid";

/** Invalid import input; actions translate `key` via `admin.sync.errors`. */
export class SyncInputError extends Error {
  readonly key: SyncErrorKey;
  readonly values: Record<string, string | number>;
  readonly row?: number;

  constructor(
    key: SyncErrorKey,
    values: Record<string, string | number> = {},
    row?: number,
  ) {
    super(row === undefined ? key : `Row ${row}: ${key}`);
    this.name = "SyncInputError";
    this.key = key;
    this.values = values;
    this.row = row;
  }
}

export function parseIncoming(rawText: string): IncomingMember[] {
  if (Buffer.byteLength(rawText, "utf8") > MAX_SYNC_BYTES)
    throw new SyncInputError("tooLarge", {
      megabytes: MAX_SYNC_BYTES / 1_000_000,
    });
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new SyncInputError("invalidJson");
  }
  if (!Array.isArray(parsed)) throw new SyncInputError("notArray");
  if (!parsed.length) throw new SyncInputError("empty");
  if (parsed.length > MAX_SYNC_ROWS)
    throw new SyncInputError("tooManyRows", { max: MAX_SYNC_ROWS });
  const ids = new Set<string>();
  return parsed.map((row, index) => {
    const fail = (
      key: SyncErrorKey,
      values?: Record<string, string>,
    ): never => {
      throw new SyncInputError(key, values, index + 1);
    };
    if (!row || typeof row !== "object" || Array.isArray(row))
      fail("rowNotObject");
    if (typeof row.externalUuid !== "string" || !row.externalUuid.trim())
      fail("externalUuidRequired");
    const externalUuid = row.externalUuid.trim();
    if (ids.has(externalUuid)) fail("duplicateExternalUuid");
    ids.add(externalUuid);
    if (typeof row.firstName !== "string" || typeof row.lastName !== "string")
      fail("namesRequired");
    const optionalString = (key: string) => {
      if (row[key] === undefined) return undefined;
      if (row[key] !== null && typeof row[key] !== "string")
        fail("stringOrNull", { field: key });
      return row[key]?.trim() || null;
    };
    if (row.isBaptized != null && typeof row.isBaptized !== "boolean")
      fail("isBaptizedInvalid");
    const rawGender =
      typeof row.gender === "string" ? row.gender.trim().toLowerCase() : "";
    const gender =
      rawGender === "male" ? "m" : rawGender === "female" ? "f" : rawGender;
    if (gender !== "m" && gender !== "f") {
      return fail("genderInvalid");
    }
    // Explicit allowlist: nested source data and arbitrary keys never reach writes.
    return {
      externalUuid,
      externalHouseholdUuid: optionalString("externalHouseholdUuid"),
      externalHouseholdRole: optionalString("externalHouseholdRole"),
      firstName: row.firstName.trim().replace(/\s+/g, " "),
      lastName: row.lastName.trim().replace(/\s+/g, " "),
      gender,
      birthDate:
        typeof row.birthDate === "string" ? row.birthDate.trim() || null : null,
      email: optionalString("email"),
      isBaptized:
        typeof row.isBaptized === "boolean" ? row.isBaptized : undefined,
    };
  });
}

export function memberData(incoming: IncomingMember) {
  return {
    external_uuid: incoming.externalUuid,
    first_name: incoming.firstName,
    last_name: incoming.lastName,
    gender: incoming.gender,
    birth_date: incoming.birthDate,
    ...(incoming.email !== undefined ? { email: incoming.email } : {}),
    ...(incoming.isBaptized !== undefined
      ? { is_baptized: incoming.isBaptized }
      : {}),
    ...(incoming.externalHouseholdUuid !== undefined
      ? { external_household_uuid: incoming.externalHouseholdUuid }
      : {}),
    ...(incoming.externalHouseholdRole !== undefined
      ? { external_household_role: incoming.externalHouseholdRole }
      : {}),
  };
}

export function matchMembers(
  incoming: IncomingMember[],
  members: ExistingMember[],
): SyncDiff {
  const byUuid = new Map(
    members.filter((m) => m.external_uuid).map((m) => [m.external_uuid, m]),
  );
  const seen = new Set(incoming.map((m) => m.externalUuid));
  const diff: SyncDiff = { new: [], moved: [], updated: [], unchanged: [] };
  for (const row of incoming) {
    const existing = byUuid.get(row.externalUuid);
    if (!existing) {
      diff.new.push(row);
      continue;
    }
    const changes: FieldChanges = {};
    for (const [key, value] of Object.entries(memberData(row))) {
      const before = existing[key as keyof ExistingMember];
      if (before !== value) changes[key] = { from: before, to: value };
    }
    const reactivate = existing.is_moved_out;
    if (Object.keys(changes).length || reactivate)
      diff.updated.push({ existing, incoming: row, changes, reactivate });
    else
      diff.unchanged.push({
        id: existing.id,
        first_name: existing.first_name,
        last_name: existing.last_name,
      });
  }
  diff.moved = members.filter(
    (m) => m.external_uuid && !seen.has(m.external_uuid) && !m.is_moved_out,
  );
  return diff;
}
