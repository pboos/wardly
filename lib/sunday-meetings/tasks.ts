import { sundayMeetingError } from "./error-messages.ts";
import { prisma } from "@/lib/prisma";
import { loadTaskTypes } from "@/lib/tasks/loader";
import { memberBirthYear, ordinationIneligible, parseTaskDetails, resolveTaskType } from "@/lib/tasks/details";
import { addTaskItemInTransaction } from "./task-item-service.ts";
import type { Transaction } from "./rules.ts";
import {
  isSundayMeetingTaskItemType,
  parseItemMetadata,
  type SundayMeetingTaskCandidateGroup,
  type SundayMeetingTaskItemType,
} from "./types.ts";

export async function loadSundayMeetingTaskCandidates(
  wardId: string,
  db: Transaction = prisma,
): Promise<SundayMeetingTaskCandidateGroup[]> {
  const [taskTypes, tasks] = await Promise.all([
    loadTaskTypes(wardId, db),
    db.task.findMany({
      where: { ward_id: wardId, completed_at: null },
      include: {
        member: { select: { first_name: true, last_name: true, birth_date: true } },
        sunday_meeting_item: {
          select: { metadata: true, sunday_meeting: { select: { id: true, date: true } } },
        },
      },
      orderBy: [{ type: "asc" }, { created_at: "asc" }],
    }),
  ]);

  const typesByName = new Map(taskTypes.map(type => [type.type, type]));
  const groups = new Map<
    SundayMeetingTaskItemType,
    SundayMeetingTaskCandidateGroup
  >();
  for (const task of tasks) {
    const scheduledItem = task.sunday_meeting_item[0];
    if (parseItemMetadata(scheduledItem?.metadata ?? null)?.welcomed) continue;
    const base = typesByName.get(task.type);
    if (!base) continue;
    const details = parseTaskDetails(task.type, task.details);
    const type = resolveTaskType(base, details);
    const state = type.states.find(entry => entry.state === task.state);
    if (!state || state.state_group === "closed" || !isSundayMeetingTaskItemType(state.sunday_meeting_item_type)) continue;
    const itemType = state.sunday_meeting_item_type;
    if (itemType === "sustain" && ordinationIneligible(details, memberBirthYear(task.member?.birth_date ?? null))) continue;
    const memberName = task.member
      ? `${task.member.first_name} ${task.member.last_name}`.trim()
      : null;
    const group = groups.get(itemType) ?? { itemType, items: [] };
    group.items.push({
      typeLabel: type.name,
      stateLabel: state.label,
      labelType: type,
      state: task.state,
      id: task.id,
      itemType,
      title: task.title,
      description: task.description,
      memberName,
      details,
      scheduledMeeting: scheduledItem?.sunday_meeting ?? null,
    });
    groups.set(itemType, group);
  }

  return [...groups.values()];
}

export async function addSuggestedTasksToMeeting(
  wardId: string,
  meetingId: string,
  taskIds: string[],
): Promise<string[]> {
  if (
    !Array.isArray(taskIds) ||
    !taskIds.length ||
    taskIds.some((id) => typeof id !== "string" || !id)
  ) {
    throw sundayMeetingError("selectTasks");
  }
  return prisma.$transaction(async (tx) => {
    const candidates = (
      await loadSundayMeetingTaskCandidates(wardId, tx)
    ).flatMap((group) => group.items);
    const ids: string[] = [];
    for (const taskId of new Set(taskIds)) {
      const candidate = candidates.find((item) => item.id === taskId);
      if (!candidate || !isSundayMeetingTaskItemType(candidate.itemType)) {
        throw sundayMeetingError("taskNotSuggested");
      }
      ids.push(
        await addTaskItemInTransaction(
          tx,
          wardId,
          meetingId,
          taskId,
          candidate.itemType,
        ),
      );
    }
    return ids;
  });
}

export async function addSuggestedTaskToMeeting(
  wardId: string,
  meetingId: string,
  taskId: string,
): Promise<string> {
  return (await addSuggestedTasksToMeeting(wardId, meetingId, [taskId]))[0];
}
