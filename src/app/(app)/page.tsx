import { getDashboardData } from "@/modules/reports/dashboard";
import { DashboardWorkspace } from "@/components/dashboard/DashboardWorkspace";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const initialData = await getDashboardData({ range: "30d" });
  return <DashboardWorkspace initialData={initialData} />;
}
