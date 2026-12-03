import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import {
  formatJalaliAscii,
  formatJalaliDate,
  formatJalaliDateTime,
  formatTehranTime,
} from "@/lib/jalali";
import { getTaskDetail } from "@/modules/tasks/service";
import { TaskDetailWorkspace } from "./TaskDetailWorkspace";

export const dynamic = "force-dynamic";

export default async function TaskDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const detail = await getTaskDetail(id);
  if (!detail) {
    notFound();
  }

  const [statuses, projects, employees, teams] = await Promise.all([
    db.taskStatus.findMany({ orderBy: { sortOrder: "asc" } }),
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

  const { task, attachments, activities } = detail;

  return (
    <TaskDetailWorkspace
      task={{
        id: task.id,
        title: task.title,
        description: task.description,
        projectId: task.projectId,
        projectName: task.project.name,
        projectCode: task.project.code,
        teamId: task.teamId,
        teamName: task.team?.name ?? null,
        statusId: task.statusId,
        statusName: task.status.name,
        statusColor: task.status.color,
        priority: task.priority,
        color: task.color,
        location: task.location,
        startDateJalali: task.startDate ? formatJalaliAscii(task.startDate) : "",
        deadlineJalali: task.deadline ? formatJalaliAscii(task.deadline) : "",
        createdAtLabel: formatJalaliDateTime(task.createdAt),
        startDateLabel: task.startDate ? formatJalaliDate(task.startDate) : null,
        deadlineLabel: task.deadline ? formatJalaliDate(task.deadline) : null,
        completedAtLabel: task.completedAt
          ? formatJalaliDateTime(task.completedAt)
          : null,
        assigneeIds: task.assignees.map((a) => a.employee.id),
        assignees: task.assignees.map((a) => ({
          id: a.employee.id,
          name: `${a.employee.firstName} ${a.employee.lastName}`,
          jobTitle: a.employee.jobTitle,
        })),
      }}
      scheduleEvents={task.scheduleEvents.map((ev) => ({
        id: ev.id,
        title: ev.title,
        dateLabel: formatJalaliDate(ev.eventDate),
        timeLabel:
          ev.startAt && ev.endAt
            ? `${formatTehranTime(ev.startAt)} تا ${formatTehranTime(ev.endAt)}`
            : "بدون ساعت مشخص",
        status: ev.status,
        assignees: ev.assignees.map(
          (a) => `${a.employee.firstName} ${a.employee.lastName}`
        ),
      }))}
      attachments={attachments}
      activities={activities}
      projects={projects.map((p) => ({
        id: p.id,
        label: `${p.name} (${p.code})`,
      }))}
      employees={employees.map((e) => ({
        id: e.id,
        label: `${e.firstName} ${e.lastName}`,
      }))}
      teams={teams.map((t) => ({ id: t.id, label: t.name }))}
      statuses={statuses.map((s) => ({
        id: s.id,
        name: s.name,
        color: s.color,
      }))}
      todayJalali={formatJalaliAscii(new Date())}
    />
  );
}
