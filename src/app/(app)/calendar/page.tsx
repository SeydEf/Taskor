import { db } from "@/lib/db";
import { formatJalaliAscii, formatTehranTime } from "@/lib/jalali";
import { normalizePersianInput } from "@/lib/persian";
import { getCalendarData } from "@/modules/schedule/service";
import { CalendarWorkspace } from "./CalendarWorkspace";

export const dynamic = "force-dynamic";

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{
    view?: string;
    date?: string;
    employeeId?: string;
    teamId?: string;
    projectId?: string;
  }>;
}) {
  const params = await searchParams;
  const view =
    params.view === "day" || params.view === "week" || params.view === "month"
      ? params.view
      : "week";
  const filters = {
    employeeId: params.employeeId || "",
    teamId: params.teamId || "",
    projectId: params.projectId || "",
  };

  const [calendar, projects, employees, teams, statuses] = await Promise.all([
    getCalendarData(view, params.date, {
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

  return (
    <CalendarWorkspace
      view={calendar.view}
      currentJalali={calendar.currentJalali}
      todayJalali={calendar.todayJalali}
      prevAnchor={calendar.prevAnchor}
      nextAnchor={calendar.nextAnchor}
      days={calendar.days.map((d) => ({
        jalaliKey: d.jalaliKey,
        jalaliDisplay: d.jalaliDisplay,
        weekdayShort: d.weekdayShort,
        events: d.events.map((ev) => ({
          id: ev.id,
          title: ev.title,
          description: ev.description,
          projectId: ev.projectId,
          teamId: ev.teamId,
          location: ev.location,
          eventDateJalali: formatJalaliAscii(ev.eventDate),
          hasTime: Boolean(ev.startAt && ev.endAt),
          startTime: ev.startAt
            ? normalizePersianInput(formatTehranTime(ev.startAt))
            : "09:00",
          endTime: ev.endAt
            ? normalizePersianInput(formatTehranTime(ev.endAt))
            : "11:00",
          timeLabel:
            ev.startAt && ev.endAt
              ? `${formatTehranTime(ev.startAt)}-${formatTehranTime(ev.endAt)}`
              : null,
          status: ev.status,
          priority: ev.priority,
          color: ev.color,
          projectLabel: ev.project
            ? `${ev.project.name} (${ev.project.code})`
            : null,
          assigneeIds: ev.assignees.map((a) => a.employee.id),
          assignees: ev.assignees.map(
            (a) => `${a.employee.firstName} ${a.employee.lastName}`
          ),
        })),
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
      statuses={statuses.map((s) => ({
        id: s.id,
        name: s.name,
        color: s.color,
      }))}
      filters={filters}
    />
  );
}
