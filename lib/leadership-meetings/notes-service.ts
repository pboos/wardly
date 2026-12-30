import { leadershipError } from "./error-messages";
import { itemForWard, type Db } from "./store";
import { saveSharedNotes } from "./topics";
import type { SharedNotesEdit } from "./types";

export async function saveDiscussionNotes(
  db: Db,
  wardId: string,
  input: { itemId: string; decision: string; expectedDecision: string; sharedNotes?: SharedNotesEdit },
) {
  if (typeof input.decision !== "string" || input.decision.length > 4000 ||
      typeof input.expectedDecision !== "string")
    throw leadershipError("discussionNotesTooLong");
  const item = await itemForWard(db, wardId, input.itemId, false);
  await saveSharedNotes(db, item, input.sharedNotes);
  if (item.decision === input.decision.trim()) return;
  if (item.decision !== input.expectedDecision)
    throw leadershipError("discussionNotesConflict");
  await db.meeting_agenda_item.update({
    where: { id: item.id },
    data: { decision: input.decision.trim(), updated_at: new Date() },
  });
}
