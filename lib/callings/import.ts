import { positionFor, positionKey } from "./catalog";
import type { Assignment, Member, PdfRow, Position, Report } from "./types";

function normalized(value: string) {
  return value.normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();
}

export type Match = {
  source: PdfRow;
  position: Position;
  memberId: string | null;
  skipped: boolean;
};

export function matchReport(report: Report, members: Member[]): Match[] {
  const byName = new Map<string, string | null>();
  for (const m of members) {
    if (m.moved) continue;
    const key = normalized(m.last + ", " + m.first);
    byName.set(key, byName.has(key) ? null : m.id);
  }
  return report.rows.flatMap((source) => {
    const position = positionFor(source);
    if (!position) return [];
    const memberId = source.name ? (byName.get(normalized(source.name)) ?? null) : null;
    return [{ source, position, memberId, skipped: false }];
  });
}

export function matchedRows(matches: Match[]): Assignment[] {
  return matches.flatMap(({ source, position, memberId, skipped }) =>
    skipped || (source.name && !memberId) ? [] : [{ position, memberId, sustained: source.sustained }],
  );
}

export function compareRoster(current: Assignment[], next: Assignment[]) {
  const removed = [...current];
  const added: Assignment[] = [];
  for (const row of next) {
    const key = positionKey(row.position);
    const index = removed.findIndex(
      (old) =>
        old.memberId === row.memberId && old.sustained === row.sustained && positionKey(old.position) === key,
    );
    if (index === -1) added.push(row);
    else removed.splice(index, 1);
  }
  return { added, removed, unchanged: current.length - removed.length };
}
