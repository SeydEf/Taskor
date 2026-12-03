import type { InvoiceStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { formatJalaliAscii, formatJalaliDate } from "@/lib/jalali";
import { listInvoices } from "@/modules/invoices/service";
import { INVOICE_STATUS_VALUES } from "@/modules/invoices/validators";
import { InvoicesWorkspace } from "./InvoicesWorkspace";

export const dynamic = "force-dynamic";

const VALID_STATUSES = new Set<InvoiceStatus>(INVOICE_STATUS_VALUES);
const VALID_SORT_BY = new Set([
  "receivedAt",
  "amount",
  "status",
  "invoiceNumber",
]);

export default async function InvoicesPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    status?: string;
    vendor?: string;
    deliveredBy?: string;
    projectId?: string;
    dateFrom?: string;
    dateTo?: string;
    minAmount?: string;
    maxAmount?: string;
    sortBy?: string;
    sortDir?: string;
    page?: string;
  }>;
}) {
  const params = await searchParams;
  const status =
    params.status && VALID_STATUSES.has(params.status as InvoiceStatus)
      ? (params.status as InvoiceStatus)
      : "ALL";
  const sortBy =
    params.sortBy && VALID_SORT_BY.has(params.sortBy)
      ? (params.sortBy as "receivedAt" | "amount" | "status" | "invoiceNumber")
      : "receivedAt";
  const sortDir = params.sortDir === "asc" ? "asc" : "desc";
  const page = Math.max(1, Number(params.page) || 1);

  const [res, projects] = await Promise.all([
    listInvoices({
      search: params.q?.trim() ?? "",
      status,
      vendor: params.vendor?.trim() ?? "",
      deliveredBy: params.deliveredBy?.trim() ?? "",
      projectId: params.projectId || "",
      dateFrom: params.dateFrom || "",
      dateTo: params.dateTo || "",
      minAmount: params.minAmount || "",
      maxAmount: params.maxAmount || "",
      sortBy,
      sortDir,
      page,
      pageSize: 15,
    }),
    db.project.findMany({
      where: { archivedAt: null, status: { not: "ARCHIVED" } },
      orderBy: { createdAt: "desc" },
      select: { id: true, code: true, name: true },
    }),
  ]);

  return (
    <InvoicesWorkspace
      items={res.items.map((inv) => ({
        id: inv.id,
        invoiceNumber: inv.invoiceNumber,
        vendor: inv.vendor,
        deliveredBy: inv.deliveredBy,
        issuedAtJalali: inv.issuedAt ? formatJalaliAscii(inv.issuedAt) : "",
        receivedAtJalali: formatJalaliAscii(inv.receivedAt),
        receivedAtLabel: formatJalaliDate(inv.receivedAt),
        amount: inv.amount.toString(),
        currency: inv.currency,
        category: inv.category,
        description: inv.description,
        managerNotes: inv.managerNotes,
        handedToCommerceAtJalali: inv.handedToCommerceAt
          ? formatJalaliAscii(inv.handedToCommerceAt)
          : "",
        commerceReceiver: inv.commerceReceiver,
        handedToAccountingAtJalali: inv.handedToAccountingAt
          ? formatJalaliAscii(inv.handedToAccountingAt)
          : "",
        accountingReceiver: inv.accountingReceiver,
        status: inv.status,
        projectId: inv.projectId,
        projectLabel: inv.project
          ? `${inv.project.name} (${inv.project.code})`
          : null,
      }))}
      total={res.total}
      totalAmount={res.totalAmount.toString()}
      page={res.page}
      pageSize={res.pageSize}
      projects={projects.map((p) => ({
        id: p.id,
        label: `${p.name} (${p.code})`,
      }))}
      todayJalali={formatJalaliAscii(new Date())}
      filters={{
        q: params.q ?? "",
        status,
        vendor: params.vendor ?? "",
        deliveredBy: params.deliveredBy ?? "",
        projectId: params.projectId ?? "",
        dateFrom: params.dateFrom ?? "",
        dateTo: params.dateTo ?? "",
        minAmount: params.minAmount ?? "",
        maxAmount: params.maxAmount ?? "",
        sortBy,
        sortDir,
      }}
    />
  );
}
