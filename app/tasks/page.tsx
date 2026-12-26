import { getCurrentUser } from "@/lib/auth/dal";
import { prisma } from "@/lib/prisma";
import { PAST_LIMIT } from "@/lib/tasks/types";
import { memberBirthYear, parseTaskDetails } from "@/lib/tasks/details";
import { resolveHymnLocale } from "@/lib/hymns/locales";
import { loadTaskTypes } from "@/lib/tasks/loader";
import type { Task, WardMember, WardUser } from "@/lib/tasks/types";
import { localToday } from "@/lib/sunday-meetings/calendar";
import { TasksView } from "./tasks-view";

export default async function TasksPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string | string[]; task?: string }>;
}) {
  const params = await searchParams;
  const linkedId = typeof params.task === "string" ? params.task : undefined;
  const initialFilter = params.filter === "mine" ? "mine" : "all";
  const user = await getCurrentUser();
  const wardId = user.ward_id;
  const ward = await prisma.ward.findUniqueOrThrow({
    where: { id: wardId }, select: { time_zone: true, content_locale: true },
  });

  const [activeTasks, pastTasks, users, members, taskTypes] = await Promise.all(
    [
      prisma.task.findMany({
        where: { ward_id: wardId, completed_at: null },
        orderBy: [{ created_at: "desc" }, { type: "asc" }],
        include: {
          stars: { where: { user_id: user.id }, select: { user_id: true } },
          assigned_user: { select: { name: true } },
          member: { select: { first_name: true, last_name: true } },
        },
      }),
      prisma.task.findMany({
        where: { ward_id: wardId, NOT: { completed_at: null } },
        orderBy: [{ completed_at: "desc" }],
        take: PAST_LIMIT,
        include: {
          assigned_user: { select: { name: true } },
          member: { select: { first_name: true, last_name: true } },
        },
      }),
      prisma.user.findMany({
        where: { ward_id: wardId },
        select: { id: true, name: true, email: true },
        orderBy: { name: "asc" },
      }),
      prisma.member.findMany({
        where: { ward_id: wardId },
        select: {
          id: true,
          first_name: true,
          last_name: true,
          birth_date: true,
          tag_assignments: {
            where: { tag: { is_default_excluded: true } },
            select: { tag: { select: { id: true, name: true, color: true } } },
          },
        },
        orderBy: [{ last_name: "asc" }, { first_name: "asc" }],
      }),
      loadTaskTypes(wardId),
    ],
  );

  if (linkedId && ![...activeTasks, ...pastTasks].some(t => t.id === linkedId)) {
    const older = await prisma.task.findFirst({
      where: { id: linkedId, ward_id: wardId, NOT: { completed_at: null } },
      include: {
        assigned_user: { select: { name: true } },
        member: { select: { first_name: true, last_name: true } },
      },
    });
    if (older) pastTasks.push(older);
  }

  const mappedActive: Task[] = activeTasks.map(mapTask);
  const mappedPast: Task[] = pastTasks.map(mapTask);
  const mappedUsers: WardUser[] = users;
  const mappedMembers: WardMember[] = members.map(
    ({ tag_assignments, birth_date, ...member }) => ({
      ...member,
      birthYear: memberBirthYear(birth_date),
      exclusionTags: tag_assignments.map(({ tag }) => tag),
    }),
  );

  return (
    <TasksView
      key={JSON.stringify([initialFilter, linkedId])}
      initialTaskId={linkedId}
      initialFilter={initialFilter}
      activeTasks={mappedActive}
      pastTasks={mappedPast}
      users={mappedUsers}
      members={mappedMembers}
      taskTypes={taskTypes}
      currentUserId={user.id}
      timeZone={ward.time_zone}
      language={resolveHymnLocale(ward.content_locale) ?? "en"}
      initialToday={localToday(ward.time_zone)}
    />
  );
}

function mapTask(t: {
  id: string;
  ward_id: string;
  type: string;
  state: string;
  title: string | null;
  details: string | null;
  description: string | null;
  assigned_user_id: string | null;
  owner_user_id: string | null;
  member_id: string | null;
  due_date: string | null;
  hide_until_date: string | null;
  priority: string;
  duration_minutes: number | null;
  completed_at: string | null;
  created_at: Date;
  stars?: { user_id: string }[];
  assigned_user?: { name: string } | null;
  member?: { first_name: string; last_name: string } | null;
}): Task {
  return {
    is_starred: (t.stars?.length ?? 0) > 0,
    id: t.id,
    ward_id: t.ward_id,
    type: t.type,
    state: t.state,
    title: t.title,
    details: parseTaskDetails(t.type, t.details),
    description: t.description,
    assigned_user_id: t.assigned_user_id,
    owner_user_id: t.owner_user_id,
    assigned_user_name: t.assigned_user?.name ?? null,
    member_id: t.member_id,
    member_first_name: t.member?.first_name ?? null,
    member_last_name: t.member?.last_name ?? null,
    due_date: t.due_date,
    hide_until_date: t.hide_until_date,
    priority: t.priority,
    duration_minutes: t.duration_minutes,
    completed_at: t.completed_at,
    created_at: t.created_at.toISOString(),
  };
}
