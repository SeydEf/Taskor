import { db } from "@/lib/db";
import {
  formatJalaliAscii,
  formatJalaliDate,
  formatJalaliWeekday,
  formatTehranTime,
  getTehranWallParts,
} from "@/lib/jalali";
import { normalizePersianInput } from "@/lib/persian";
import { getDailyOperationsData } from "@/modules/schedule/service";
import { DailyOperationsWorkspace } from "./DailyOperationsWorkspace";

export const dynamic = "force-dynamic";

export default async function DailyPage({
  searchParams,
}: {
  searchParams: Promise<{
    date?: string;
    view?: string;
    employeeId?: string;
    teamId?: string;
    projectId?: string;
  }>;
}) {
  const params = await searchParams;
  const initialView = params.view === "kanban" ? "kanban" : "timeline";
  const filters = {
    employeeId: params.employeeId || "",
    teamId: params.teamId || "",
    projectId: params.projectId || "",
  };

  const [daily, projects, employees, teams, statuses] = await Promise.all([
    getDailyOperationsData(params.date, {
      employeeId: filters.employeeId || undefined,
      teamId: filters.teamId || undefined,
      projectId: filters.projectId || undefined,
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
    db.taskStatus.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);

  const conflictSet = new Set(daily.conflictingEventIds);

  function serializeEvent(
    ev: (typeof daily.timedEvents)[number] | (typeof daily.untimedEvents)[number]
  ) {
    const hasTime = Boolean(ev.startAt && ev.endAt);
    const startHour = ev.startAt ? getTehranWallParts(ev.startAt).hour : null;
    return {
      id: ev.id,
      title: ev.title,
      description: ev.description,
      projectId: ev.project?.id ?? null,
      projectLabel: ev.project ? `${ev.project.name} (${ev.project.code})` : null,
      teamId: ev.team?.id ?? null,
      teamName: ev.team?.name ?? null,
      location: ev.location,
      eventDateJalali: formatJalaliAscii(ev.eventDate),
      eventDateDisplay: formatJalaliDate(ev.eventDate),
      hasTime,
      startTime: ev.startAt
        ? normalizePersianInput(formatTehranTime(ev.startAt))
        : "09:00",
      endTime: ev.endAt
        ? normalizePersianInput(formatTehranTime(ev.endAt))
        : "11:00",
      startHour,
      status: ev.status,
      priority: ev.priority,
      color: ev.color,
      sortOrder: ev.sortOrder,
      assigneeIds: ev.assignees.map((a) => a.employee.id),
      assigneeNames: ev.assignees.map(
        (a) => `${a.employee.firstName} ${a.employee.lastName}`
      ),
      hasConflict: conflictSet.has(ev.id),
    };
  }

  return (
    <DailyOperationsWorkspace
      initialView={initialView}
      currentJalali={daily.currentJalali}
      currentWeekdayLabel={formatJalaliWeekday(daily.anchorDate)}
      prevJalali={daily.prevJalali}
      nextJalali={daily.nextJalali}
      todayJalali={daily.todayJalali}
      timedEvents={daily.timedEvents.map(serializeEvent)}
      untimedEvents={daily.untimedEvents.map(serializeEvent)}
      overdueEvents={daily.overdueEvents.map(serializeEvent)}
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
      filters={filters}
    />
  );
}
