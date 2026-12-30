import { leadershipError } from "./error-messages";
import type { Db } from "./store";
import type { SharedNotesEdit } from "./types";

type TopicLinks = {
  occurrences: { occurrence: { template: { topic_id: string } } }[];
};

export function topicId(item: TopicLinks): string {
  const ids = new Set(item.occurrences.map((link) => link.occurrence.template.topic_id));
  const id = ids.values().next().value;
  if (ids.size !== 1 || !id)
    throw leadershipError("inconsistentTopics");
  return id;
}

export async function saveSharedNotes(
  db: Db,
  item: TopicLinks & { meeting: { series_id: string } },
  edit: SharedNotesEdit | undefined,
) {
  if (edit === undefined) return;
  if (!edit || typeof edit.value !== "string" || typeof edit.expected !== "string" ||
      edit.value.length > 4000 || edit.expected.length > 4000)
    throw leadershipError("sharedNotesTooLong");
  const topic = await db.meeting_agenda_topic.findFirst({
    where: { id: topicId(item), series_id: item.meeting.series_id },
  });
  if (!topic) throw leadershipError("topicNotFound");
  const value = edit.value.trim();
  if (topic.notes === value) return;
  if (topic.notes !== edit.expected)
    throw leadershipError("sharedNotesConflict");
  await db.meeting_agenda_topic.update({
    where: { id: topic.id },
    data: { notes: value, updated_at: new Date() },
  });
}
