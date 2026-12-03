import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { formatJalaliAscii, formatJalaliDate } from "@/lib/jalali";
import { getInvoiceDetail } from "@/modules/invoices/service";
import { InvoiceDetailWorkspace } from "./InvoiceDetailWorkspace";

export const dynamic = "force-dynamic";

export default async function InvoiceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const detail = await getInvoiceDetail(id);
  if (!detail) notFound();

  const projects = await db.project.findMany({
    where: { archivedAt: null, status: { not: "ARCHIVED" } },
    orderBy: { createdAt: "desc" },
    select: { id: true, code: true, name: true },
  });

  const { invoice, attachments, activities } = detail;

  return (
    <InvoiceDetailWorkspace
      invoice={{
        id: invoice.id,
        invoiceNumber: invoice.invoiceNumber,
        vendor: invoice.vendor,
        deliveredBy: invoice.deliveredBy,
        issuedAtJalali: invoice.issuedAt
          ? formatJalaliAscii(invoice.issuedAt)
          : "",
        receivedAtJalali: formatJalaliAscii(invoice.receivedAt),
        issuedAtLabel: invoice.issuedAt
          ? formatJalaliDate(invoice.issuedAt)
          : null,
        receivedAtLabel: formatJalaliDate(invoice.receivedAt),
        amount: invoice.amount.toString(),
        currency: invoice.currency,
        category: invoice.category,
        description: invoice.description,
        managerNotes: invoice.managerNotes,
        handedToCommerceAtJalali: invoice.handedToCommerceAt
          ? formatJalaliAscii(invoice.handedToCommerceAt)
          : "",
        handedToCommerceAtLabel: invoice.handedToCommerceAt
          ? formatJalaliDate(invoice.handedToCommerceAt)
          : null,
        commerceReceiver: invoice.commerceReceiver,
        handedToAccountingAtJalali: invoice.handedToAccountingAt
          ? formatJalaliAscii(invoice.handedToAccountingAt)
          : "",
        handedToAccountingAtLabel: invoice.handedToAccountingAt
          ? formatJalaliDate(invoice.handedToAccountingAt)
          : null,
        accountingReceiver: invoice.accountingReceiver,
        status: invoice.status,
        projectId: invoice.projectId,
        projectLabel: invoice.project
          ? `${invoice.project.name} (${invoice.project.code})`
          : null,
      }}
      attachments={attachments}
      activities={activities}
      projects={projects.map((p) => ({
        id: p.id,
        label: `${p.name} (${p.code})`,
      }))}
      todayJalali={formatJalaliAscii(new Date())}
    />
  );
}
