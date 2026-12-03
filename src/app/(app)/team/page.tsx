import {
  listActiveEmployeeOptions,
  listEmployees,
  listTeams,
} from "@/modules/people/service";
import { TeamWorkspace } from "./TeamWorkspace";

export const dynamic = "force-dynamic";

export default async function TeamPage({
  searchParams,
}: {
  searchParams: Promise<{
    tab?: string;
    q?: string;
    active?: string;
    page?: string;
  }>;
}) {
  const params = await searchParams;
  const activeTab = params.tab === "teams" ? "teams" : "employees";
  const search = params.q?.trim() ?? "";
  const activeFilter =
    params.active === "active" || params.active === "inactive"
      ? params.active
      : "all";
  const page = Math.max(1, Number(params.page) || 1);

  const [empResult, teams, activeEmployeeOptions] = await Promise.all([
    listEmployees({ search, active: activeFilter, page, pageSize: 12 }),
    listTeams(),
    listActiveEmployeeOptions(),
  ]);

  return (
    <TeamWorkspace
      activeTab={activeTab}
      search={search}
      activeFilter={activeFilter}
      page={empResult.page}
      pageSize={empResult.pageSize}
      totalEmployees={empResult.total}
      employees={empResult.items}
      teams={teams}
      activeEmployeeOptions={activeEmployeeOptions}
    />
  );
}
