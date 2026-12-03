import { db } from "@/lib/db";
import { getWeeklyCapacityMatrix } from "@/modules/capacity/service";
import { CapacityWorkspace } from "./CapacityWorkspace";

export const dynamic = "force-dynamic";

export default async function CapacityPage({
  searchParams,
}: {
  searchParams: Promise<{
    date?: string;
    employeeId?: string;
    teamId?: string;
  }>;
}) {
  const params = await searchParams;
  const filters = {
    employeeId: params.employeeId || "",
    teamId: params.teamId || "",
  };

  const [matrix, projects, employees, teams] = await Promise.all([
    getWeeklyCapacityMatrix({
      weekAnchorJalali: params.date,
      employeeId: filters.employeeId || undefined,
      teamId: filters.teamId || undefined,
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
    <CapacityWorkspace
      currentJalali={matrix.currentJalali}
      todayJalali={matrix.todayJalali}
      prevWeekJalali={matrix.prevWeekJalali}
      nextWeekJalali={matrix.nextWeekJalali}
      weekDays={matrix.weekDays}
      rows={matrix.rows}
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
