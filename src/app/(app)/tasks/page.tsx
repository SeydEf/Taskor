import type { Priority } from "@prisma/client";
import { db } from "@/lib/db";
import { formatJalaliDate, getTehranDayBounds } from "@/lib/jalali";
import { listKanbanData } from "@/modules/tasks/service";
import { KanbanWorkspace } from "./KanbanWorkspace";

export const dynamic = "force-dynamic";

const VALID_PRIORITIES = new Set<Priority>(["URGENT", "HIGH", "MEDIUM", "LOW"]);

export default async function TasksPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    projectId?: string;
    assigneeId?: string;
    statusId?: string;
    priority?: string;
    deadlineFrom?: string;
    deadlineTo?: string;
    overdue?: string;
    unassigned?: string;
  }>;
}) {
  const params = await searchParams;
  const priority =
    params.priority && VALID_PRIORITIES.has(params.priority as Priority)
      ? (params.priority as Priority)
      : "ALL";

  const [{ statuses, tasks }, projects, employees, teams] = await Promise.all([
    listKanbanData({
      search: params.q?.trim(),
      projectId: params.projectId || undefined,
      assigneeId: params.assigneeId || undefined,
      statusId: params.statusId || undefined,
      priority,
      deadlineFrom: params.deadlineFrom || undefined,
      deadlineTo: params.deadlineTo || undefined,
      overdueOnly: params.overdue === "1",
      unassignedOnly: params.unassigned === "1",
    }),
    db.project.findMany({
      where: { archivedAt: null, status: { not: "ARCHIVED" } },
      orderBy: { createdAt: "desc" },
      select: { id: true, code: true, name: true },
    }),
    db.employee.findMany({
      where: { archivedAt: null, isActive: true },
      orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
      select: { id: true, firstName: true, lastName: true },
    }),
    db.team.findMany({
      where: { archivedAt: null },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  const { start: todayStart } = getTehranDayBounds(new Date());

  return (
    <KanbanWorkspace
      columns={statuses.map((s) => ({
        id: s.id,
        slug: s.slug,
        name: s.name,
        color: s.color,
        sortOrder: s.sortOrder,
        isCompleted: s.isCompleted,
      }))}
      initialTasks={tasks.map((t) => ({
        id: t.id,
        title: t.title,
        statusId: t.statusId,
        priority: t.priority,
        color: t.color,
        location: t.location,
        projectId: t.project.id,
        projectCode: t.project.code,
        projectName: t.project.name,
        deadlineLabel: t.deadline ? formatJalaliDate(t.deadline) : null,
        isOverdue: Boolean(
          t.deadline && !t.status.isCompleted && t.deadline < todayStart
        ),
        assignees: t.assignees.map((a) => ({
          id: a.employee.id,
          name: `${a.employee.firstName} ${a.employee.lastName}`,
        })),
        scheduleCount: t._count.scheduleEvents,
      }))}
      projects={projects.map((p) => ({
        id: p.id,
        label: `${p.name} (${p.code})`,
      }))}
      employees={employees.map((e) => ({
        id: e.id,
        label: `${e.firstName} ${e.lastName}`,
      }))}
      teams={teams.map((t) => ({ id: t.id, label: t.name }))}
      filters={{
        q: params.q ?? "",
        projectId: params.projectId ?? "",
        assigneeId: params.assigneeId ?? "",
        statusId: params.statusId ?? "",
        priority,
        deadlineFrom: params.deadlineFrom ?? "",
        deadlineTo: params.deadlineTo ?? "",
        overdue: params.overdue === "1",
        unassigned: params.unassigned === "1",
      }}
    />
  );
}
