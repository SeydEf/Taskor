import type { Priority, ProjectStatus } from "@prisma/client";
import { formatJalaliAscii, formatJalaliDate } from "@/lib/jalali";
import { listProjects } from "@/modules/projects/service";
import { ProjectsWorkspace } from "./ProjectsWorkspace";

export const dynamic = "force-dynamic";

const VALID_STATUSES = new Set<ProjectStatus>([
  "PLANNED",
  "ACTIVE",
  "PAUSED",
  "COMPLETED",
  "CANCELLED",
  "ARCHIVED",
]);
const VALID_PRIORITIES = new Set<Priority>(["URGENT", "HIGH", "MEDIUM", "LOW"]);

export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    status?: string;
    priority?: string;
    page?: string;
  }>;
}) {
  const params = await searchParams;
  const search = params.q?.trim() ?? "";
  const statusFilter =
    params.status && VALID_STATUSES.has(params.status as ProjectStatus)
      ? (params.status as ProjectStatus)
      : "ALL";
  const priorityFilter =
    params.priority && VALID_PRIORITIES.has(params.priority as Priority)
      ? (params.priority as Priority)
      : "ALL";
  const page = Math.max(1, Number(params.page) || 1);

  const result = await listProjects({
    search,
    status: statusFilter,
    priority: priorityFilter,
    page,
    pageSize: 12,
  });

  const items = result.items.map((p) => ({
    id: p.id,
    code: p.code,
    name: p.name,
    clientName: p.clientName,
    projectType: p.projectType,
    address: p.address,
    description: p.description,
    startDateJalali: p.startDate ? formatJalaliAscii(p.startDate) : "",
    expectedEndDateJalali: p.expectedEndDate
      ? formatJalaliAscii(p.expectedEndDate)
      : "",
    actualEndDateJalali: p.actualEndDate
      ? formatJalaliAscii(p.actualEndDate)
      : "",
    expectedEndDateLabel: p.expectedEndDate
      ? formatJalaliDate(p.expectedEndDate)
      : null,
    status: p.status,
    priority: p.priority,
    counts: p._count,
  }));

  return (
    <ProjectsWorkspace
      items={items}
      total={result.total}
      page={result.page}
      pageSize={result.pageSize}
      search={search}
      statusFilter={statusFilter}
      priorityFilter={priorityFilter}
    />
  );
}
