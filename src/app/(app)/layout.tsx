import type { ReactNode } from "react";
import { db } from "@/lib/db";
import { formatJalaliAscii, formatJalaliWeekday } from "@/lib/jalali";
import { requireAdmin } from "@/modules/auth/session";
import { AppShell } from "@/components/layout/AppShell";

export default async function AppLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await requireAdmin();
  const now = new Date();
  const todayLabel = formatJalaliWeekday(now);

  const [projects, employees, teams, tasks, taskStatuses] = await Promise.all([
    db.project.findMany({
      where: { archivedAt: null, status: { not: "ARCHIVED" } },
      orderBy: { createdAt: "desc" },
      select: { id: true, code: true, name: true },
      take: 100,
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
    db.task.findMany({
      where: { archivedAt: null },
      orderBy: { createdAt: "desc" },
      select: { id: true, title: true },
      take: 100,
    }),
    db.taskStatus.findMany({
      orderBy: { sortOrder: "asc" },
      select: { id: true, name: true, color: true },
    }),
  ]);

  return (
    <AppShell
      userFullName={session.fullName}
      username={session.username}
      todayLabel={todayLabel}
      lookups={{
        todayJalali: formatJalaliAscii(now),
        projects: projects.map((p) => ({
          id: p.id,
          label: `${p.name} (${p.code})`,
        })),
        employees: employees.map((e) => ({
          id: e.id,
          label: `${e.firstName} ${e.lastName}`,
        })),
        teams: teams.map((t) => ({ id: t.id, label: t.name })),
        tasks: tasks.map((t) => ({ id: t.id, label: t.title })),
        statuses: taskStatuses,
      }}
    >
      {children}
    </AppShell>
  );
}
