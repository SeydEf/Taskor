import { formatJalaliDate } from "@/lib/jalali";
import { getReportsData } from "@/modules/reports/service";
import { ReportsWorkspace } from "./ReportsWorkspace";

export const dynamic = "force-dynamic";

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{
    tab?: string;
    dateFrom?: string;
    dateTo?: string;
  }>;
}) {
  const params = await searchParams;
  const tab =
    params.tab === "projects" ||
    params.tab === "equipment" ||
    params.tab === "invoices"
      ? params.tab
      : "employees";

  const reports = await getReportsData(params.dateFrom, params.dateTo);

  return (
    <ReportsWorkspace
      tab={tab}
      dateFrom={reports.dateFrom}
      dateTo={reports.dateTo}
      hasCustomDateRange={Boolean(params.dateFrom || params.dateTo)}
      employeeReports={reports.employeeReports}
      projectReports={reports.projectReports}
      equipmentInRange={reports.equipmentInRange.map((eq) => ({
        id: eq.id,
        trackingCode: eq.trackingCode,
        name: eq.name,
        status: eq.status,
        quantity: eq.quantity,
        receivedAtLabel: formatJalaliDate(eq.receivedAt),
        projectName: eq.project?.name ?? null,
      }))}
      equipmentStatusSummary={reports.equipmentStatusSummary.map((s) => ({
        status: s.status,
        count: s._count._all,
      }))}
      movementsInRange={reports.movementsInRange}
      invoicesInRange={reports.invoicesInRange.map((inv) => ({
        id: inv.id,
        invoiceNumber: inv.invoiceNumber,
        vendor: inv.vendor,
        amount: inv.amount.toString(),
        status: inv.status,
        receivedAtLabel: formatJalaliDate(inv.receivedAt),
        projectName: inv.project?.name ?? null,
      }))}
      invoiceSummary={{
        count: reports.invoiceSummary.count,
        totalAmount: reports.invoiceSummary.totalAmount.toString(),
        handedToCommerceCount: reports.invoiceSummary.handedToCommerceCount,
        handedToAccountingCount: reports.invoiceSummary.handedToAccountingCount,
      }}
    />
  );
}
