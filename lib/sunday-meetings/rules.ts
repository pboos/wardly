import type { Prisma } from "@/generated/prisma/client";
import {
  isSundayMeetingItemType,
  isSundayMeetingSection,
  isSundayMeetingType,
  type SundayItemMetadata,
  type SundayMeetingItemType,
  type SundayMeetingSection,
  type SundayMeetingType,
  type SundayPersonInput,
} from "./types.ts";
import { assertTimeZone } from "./calendar.ts";
import { hasAdjacentConductorText } from "./order.ts";
import type { SundayMeetingErrorKey, SundayMeetingErrorValues } from "./error.ts";
import { sundayMeetingError } from "./error-messages.ts";

/**
 * Internal validation and access helpers shared by the meeting and item
 * service modules. Not part of the library's public API.
 */

export type Transaction = Prisma.TransactionClient;

/** Shape required by the pure ordering helpers in ./order. */
export type SortableItem = {
  id: string;
  type: SundayMeetingItemType;
  section: SundayMeetingSection;
  orderIndex: number;
  createdAt: string;
  slot: string | null;
};

export function fail(
  key: SundayMeetingErrorKey,
  values?: SundayMeetingErrorValues,
): never {
  throw sundayMeetingError(key, values);
}

export function asMeetingType(value: string): SundayMeetingType {
  if (!isSundayMeetingType(value)) {
    return fail("meetingInvalidType");
  }
  return value;
}

export function asItemType(value: string): SundayMeetingItemType {
  if (!isSundayMeetingItemType(value)) {
    return fail("itemInvalidType");
  }
  return value;
}

export function asSection(value: string): SundayMeetingSection {
  if (!isSundayMeetingSection(value)) {
    return fail("itemInvalidSection");
  }
  return value;
}

/** Maximum length of free-text item content and meeting information. */
export const MAX_ITEM_TEXT_LENGTH = 10_000;

/** Maximum length of a free-text person name. */
export const MAX_PERSON_NAME_LENGTH = 200;

export function trimmedOrNull(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

/** Error keys of the capped text fields; each message takes `{max}`. */
export type CappedTextErrorKey = Extract<
  SundayMeetingErrorKey,
  "itemTextTooLong" | "informationTooLong" | "nameTooLong"
>;

/** Trimmed value that also enforces a maximum length with a clear error. */
export function trimmedOrNullCapped(
  value: string | null | undefined,
  maxLength: number,
  errorKey: CappedTextErrorKey,
): string | null {
  const trimmed = trimmedOrNull(value);
  if (trimmed && trimmed.length > maxLength) {
    return fail(errorKey, { max: maxLength });
  }
  return trimmed;
}

type RawSortableRow = {
  id: string;
  type: string;
  section: string;
  order_index: number;
  created_at: Date;
  slot: string | null;
};

export function sortableItem(item: RawSortableRow): SortableItem {
  return {
    id: item.id,
    type: asItemType(item.type),
    section: asSection(item.section),
    orderIndex: item.order_index,
    slot: item.slot,
    createdAt: item.created_at.toISOString(),
  };
}

export function sortableList(items: readonly RawSortableRow[]): SortableItem[] {
  return items.map(sortableItem);
}

export type ResolvedPerson = {
  memberId: string | null;
  personName: string | null;
};

/** Member and free-text name are mutually exclusive; both empty is allowed. */
export function resolvePersonInput(
  person: SundayPersonInput | null | undefined,
): ResolvedPerson {
  if (!person) {
    return { memberId: null, personName: null };
  }
  const memberId = trimmedOrNull(person.memberId);
  const personName = trimmedOrNullCapped(
    person.personName,
    MAX_PERSON_NAME_LENGTH,
    "nameTooLong",
  );
  if (memberId && personName) {
    fail("memberOrName");
  }
  return { memberId, personName };
}

/** Highest hymn number accepted; every published hymnbook stays far below. */
export const MAX_HYMN_NUMBER = 9999;

export function assertHymnNumber(metadata: SundayItemMetadata | null): void {
  const hymnNumber = metadata?.hymnNumber;
  if (hymnNumber === undefined || hymnNumber === null) {
    return;
  }
  if (
    !Number.isSafeInteger(hymnNumber) ||
    hymnNumber <= 0 ||
    hymnNumber > MAX_HYMN_NUMBER
  ) {
    fail("hymnNumberRange", { max: MAX_HYMN_NUMBER });
  }
}

/**
 * Serialize metadata. Only known keys are ever persisted — everything else a
 * client may have sent is dropped — and an all-empty object stores null.
 */
export function serializeMetadata(
  metadata: SundayItemMetadata | null | undefined,
): string | null {
  const hymnNumber = metadata?.hymnNumber;
  if (hymnNumber === undefined || hymnNumber === null) {
    return null;
  }
  return JSON.stringify({ hymnNumber });
}

export function assertTransitionEmpty(
  type: SundayMeetingItemType,
  content: string | null,
  metadata: string | null,
  person: ResolvedPerson,
): void {
  if (
    type === "transition" &&
    (content || metadata !== null || person.memberId || person.personName)
  ) {
    fail("transitionEmpty");
  }
}

export function assertNoAdjacentConductorText(
  items: readonly SortableItem[],
): void {
  if (hasAdjacentConductorText(items)) {
    fail("adjacentConductorText");
  }
}

/** The partial unique index backs this rule; the check gives a clean error. */
export async function assertSinglePersonItemType(
  tx: Transaction,
  meetingId: string,
  type: "leader" | "presiding",
  excludeItemId?: string,
): Promise<void> {
  const existing = await tx.sunday_meeting_item.findFirst({
    where: {
      sunday_meeting_id: meetingId,
      type,
      ...(excludeItemId ? { id: { not: excludeItemId } } : {}),
    },
    select: { id: true },
  });
  if (existing) {
    fail(type === "leader" ? "leaderExists" : "presidingExists");
  }
}

export async function requirePersonMember(
  tx: Transaction,
  wardId: string,
  memberId: string,
): Promise<void> {
  const member = await tx.member.findFirst({
    where: { id: memberId, ward_id: wardId },
    select: { id: true },
  });
  if (!member) {
    fail("memberNotInWard");
  }
}

export async function requireWard(
  tx: Transaction,
  wardId: string,
): Promise<{ id: string; time_zone: string }> {
  const ward = await tx.ward.findUnique({
    where: { id: wardId },
    select: { id: true, time_zone: true },
  });
  if (!ward) {
    fail("wardNotFound");
  }
  assertTimeZone(ward.time_zone);
  return ward;
}

export async function requireMeeting(
  tx: Transaction,
  wardId: string,
  meetingId: string,
) {
  const meeting = await tx.sunday_meeting.findFirst({
    where: { id: meetingId, ward_id: wardId },
  });
  if (!meeting) {
    fail("meetingNotFound");
  }
  return meeting;
}

export async function requireItem(
  tx: Transaction,
  wardId: string,
  itemId: string,
) {
  const item = await tx.sunday_meeting_item.findFirst({
    where: { id: itemId, sunday_meeting: { ward_id: wardId } },
    include: { sunday_meeting: true },
  });
  if (!item) {
    fail("itemNotFound");
  }
  return item;
}

export async function meetingItems(tx: Transaction, meetingId: string) {
  return tx.sunday_meeting_item.findMany({
    where: { sunday_meeting_id: meetingId },
  });
}
