import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import {
  formatJalaliAscii,
  formatJalaliDate,
  formatJalaliDateTime,
  formatTehranTime,
} from "@/lib/jalali";
import { normalizePersianInput } from "@/lib/persian";
import { getScheduleEventDetail } from "@/modules/schedule/service";
import { ScheduleDetailWorkspace } from "./ScheduleDetailWorkspace";

export const dynamic = "force-dynamic";

export default async function ScheduleDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const detail = await getScheduleEventDetail(id);
  if (!detail) {
    notFound();
  }

  const [projects, employees, teams, statuses] = await Promise.all([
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
    db.taskStatus.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);

  const { event, attachments, activities, conflicts } = detail;
  const hasTime = Boolean(event.startAt && event.endAt);

  return (
    <ScheduleDetailWorkspace
      event={{
        id: event.id,
        title: event.title,
        description: event.description,
        projectId: event.projectId,
        projectName: event.project?.name ?? null,
        projectCode: event.project?.code ?? null,
        teamId: event.teamId,
        teamName: event.team?.name ?? null,
        location: event.location,
        eventDateJalali: formatJalaliAscii(event.eventDate),
        eventDateLabel: formatJalaliDate(event.eventDate),
        hasTime,
        startTime: event.startAt
          ? normalizePersianInput(formatTehranTime(event.startAt))
          : "09:00",
        endTime: event.endAt
          ? normalizePersianInput(formatTehranTime(event.endAt))
          : "11:00",
        status: event.status,
        priority: event.priority,
        color: event.color,
        overrideConflictNote: event.overrideConflictNote,
        createdAtLabel: formatJalaliDateTime(event.createdAt),
        assigneeIds: event.assignees.map((a) => a.employee.id),
        assignees: event.assignees.map((a) => ({
          id: a.employee.id,
          name: `${a.employee.firstName} ${a.employee.lastName}`,
          jobTitle: a.employee.jobTitle,
        })),
      }}
      conflicts={conflicts.map((c) => ({
        employeeName: c.employeeName,
        conflictingTitle: c.conflictingTitle,
        timeRange: `${formatJalaliDate(c.startAt)} • ${formatTehranTime(c.startAt)} تا ${formatTehranTime(c.endAt)}`,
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
    />
  );
}
