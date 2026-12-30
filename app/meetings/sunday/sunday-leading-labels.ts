import type { SundayPersonInput } from "@/lib/sunday-meetings/types";

/** True when the person input carries an actual member or free-text name. */
export function hasSundayPerson(person: SundayPersonInput): boolean {
  return Boolean(person.memberId || person.personName?.trim());
}