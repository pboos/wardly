import Link from "next/link";
import { IconSettings } from "@tabler/icons-react";
import { getCurrentUser } from "@/lib/auth/dal";
import { prisma } from "@/lib/prisma";
import { Button } from "@/components/ui/button";
import { PAST_LIMIT } from "@/lib/tasks/types";
import { loadTaskTypes } from "@/lib/tasks/loader";
import type { Task, WardMember, WardUser } from "@/lib/tasks/types";
import { localToday } from "@/lib/sunday-meetings/calendar";
import { TasksView } from "./tasks-view";

export default async function TasksPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string | string[] }>;
}) {
  const initialFilter = (await searchParams).filter === "mine" ? "mine" : "all";
  const user = await getCurrentUser();
  const wardId = user.ward_id;
  const ward = await prisma.ward.findUniqueOrThrow({
    where: { id: wardId }, select: { time_zone: true },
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

  const mappedActive: Task[] = activeTasks.map(mapTask);
  const mappedPast: Task[] = pastTasks.map(mapTask);
  const mappedUsers: WardUser[] = users;
  const mappedMembers: WardMember[] = members.map(
    ({ tag_assignments, ...member }) => ({
      ...member,
      exclusionTags: tag_assignments.map(({ tag }) => tag),
    }),
  );

  return (
    <div className="flex flex-col gap-6">
      <header className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold text-foreground">Tasks</h1>
        <Button variant="ghost" size="sm" asChild>
          <Link href="/tasks/settings" aria-label="Task settings">
            <IconSettings className="size-4" />
            <span className="hidden sm:inline">Settings</span>
          </Link>
        </Button>
      </header>
      <TasksView
        key={initialFilter}
        initialFilter={initialFilter}
        activeTasks={mappedActive}
        pastTasks={mappedPast}
        users={mappedUsers}
        members={mappedMembers}
        taskTypes={taskTypes}
        currentUserId={user.id}
        timeZone={ward.time_zone}
        initialToday={localToday(ward.time_zone)}
      />
    </div>
  );
}

function mapTask(t: {
  id: string;
  ward_id: string;
  type: string;
  state: string;
  title: string | null;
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
