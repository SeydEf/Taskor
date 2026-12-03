import { db } from "@/lib/db";
import { formatTehranTime } from "@/lib/jalali";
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

  const [calendar, projects, employees, teams] = await Promise.all([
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
          timeLabel:
            ev.startAt && ev.endAt
              ? `${formatTehranTime(ev.startAt)}-${formatTehranTime(ev.endAt)}`
              : "بدون ساعت",
          status: ev.status,
          projectLabel: ev.project
            ? `${ev.project.name} (${ev.project.code})`
            : null,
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
      filters={filters}
    />
  );
}
