import type { Invoice, InvoiceStatus, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { formatJalaliAscii, parseJalaliToUtc } from "@/lib/jalali";
import { INVOICE_STATUS_LABELS } from "@/lib/labels";
import { logActivity } from "@/modules/activity/service";
import {
  parseIntegerToman,
  type InvoiceInput,
  type InvoiceTransitionInput,
} from "./validators";

export interface ListInvoicesParams {
  search?: string;
  status?: InvoiceStatus | "ALL";
  vendor?: string;
  deliveredBy?: string;
  projectId?: string;
  dateFrom?: string;
  dateTo?: string;
  minAmount?: string;
  maxAmount?: string;
  sortBy?: "receivedAt" | "amount" | "status" | "invoiceNumber";
  sortDir?: "asc" | "desc";
  page?: number;
  pageSize?: number;
}

function buildInvoiceSnapshot(inv: Invoice) {
  return {
    id: inv.id,
    invoiceNumber: inv.invoiceNumber,
    vendor: inv.vendor,
    deliveredBy: inv.deliveredBy,
    issuedAtJalali: inv.issuedAt ? formatJalaliAscii(inv.issuedAt) : "",
    receivedAtJalali: formatJalaliAscii(inv.receivedAt),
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
  };
}

export async function listInvoices({
  search = "",
  status = "ALL",
  vendor = "",
  deliveredBy = "",
  projectId = "",
  dateFrom = "",
  dateTo = "",
  minAmount = "",
  maxAmount = "",
  sortBy = "receivedAt",
  sortDir = "desc",
  page = 1,
  pageSize = 15,
}: ListInvoicesParams = {}) {
  const receivedFilter: Prisma.DateTimeFilter = {};
  if (dateFrom) {
    const d = parseJalaliToUtc(dateFrom, "00:00");
    if (d) receivedFilter.gte = d;
  }
  if (dateTo) {
    const d = parseJalaliToUtc(dateTo, "23:59");
    if (d) receivedFilter.lte = d;
  }

  const amountFilter: Prisma.BigIntFilter = {};
  const minAmt = minAmount ? parseIntegerToman(minAmount) : null;
  const maxAmt = maxAmount ? parseIntegerToman(maxAmount) : null;
  if (minAmt !== null) amountFilter.gte = minAmt;
  if (maxAmt !== null) amountFilter.lte = maxAmt;

  const where: Prisma.InvoiceWhereInput = {
    archivedAt: null,
    ...(status !== "ALL" ? { status } : {}),
    ...(vendor ? { vendor: { contains: vendor, mode: "insensitive" } } : {}),
    ...(deliveredBy
      ? { deliveredBy: { contains: deliveredBy, mode: "insensitive" } }
      : {}),
    ...(projectId ? { projectId } : {}),
    ...(Object.keys(receivedFilter).length > 0
      ? { receivedAt: receivedFilter }
      : {}),
    ...(Object.keys(amountFilter).length > 0 ? { amount: amountFilter } : {}),
    ...(search
      ? {
          OR: [
            { invoiceNumber: { contains: search, mode: "insensitive" } },
            { vendor: { contains: search, mode: "insensitive" } },
            { deliveredBy: { contains: search, mode: "insensitive" } },
            { category: { contains: search, mode: "insensitive" } },
            { description: { contains: search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const safePage = Math.max(1, page);
  const [items, total, aggregate] = await Promise.all([
    db.invoice.findMany({
      where,
      orderBy: { [sortBy]: sortDir },
      skip: (safePage - 1) * pageSize,
      take: pageSize,
      include: {
        project: { select: { id: true, code: true, name: true } },
      },
    }),
    db.invoice.count({ where }),
    db.invoice.aggregate({
      where,
      _sum: { amount: true },
    }),
  ]);

  return {
    items,
    total,
    totalAmount: aggregate._sum.amount ?? 0n,
    page: safePage,
    pageSize,
  };
}

export async function getInvoiceDetail(id: string) {
  const invoice = await db.invoice.findFirst({
    where: { id, archivedAt: null },
    include: {
      project: { select: { id: true, code: true, name: true } },
    },
  });
  if (!invoice) return null;

  const [attachments, activities] = await Promise.all([
    db.attachment.findMany({
      where: { entityType: "INVOICE", entityId: id },
      orderBy: { createdAt: "desc" },
    }),
    db.activityLog.findMany({
      where: { entityType: "INVOICE", entityId: id },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { actor: { select: { fullName: true } } },
    }),
  ]);

  return { invoice, attachments, activities };
}

export async function createInvoice(actorId: string, input: InvoiceInput) {
  const amount = parseIntegerToman(input.amountRaw);
  if (amount === null) throw new Error("مبلغ فاکتور نامعتبر است.");

  const issuedAt = input.issuedAt
    ? parseJalaliToUtc(input.issuedAt, "12:00")
    : null;
  const receivedAt = input.receivedAt
    ? (parseJalaliToUtc(input.receivedAt, "12:00") ?? new Date())
    : new Date();
  const handedToCommerceAt = input.handedToCommerceAt
    ? parseJalaliToUtc(input.handedToCommerceAt, "12:00")
    : null;
  const handedToAccountingAt = input.handedToAccountingAt
    ? parseJalaliToUtc(input.handedToAccountingAt, "12:00")
    : null;

  return db.$transaction(async (tx) => {
    const inv = await tx.invoice.create({
      data: {
        invoiceNumber: input.invoiceNumber,
        vendor: input.vendor,
        deliveredBy: input.deliveredBy || null,
        issuedAt,
        receivedAt,
        amount,
        currency: input.currency || "TOMAN",
        category: input.category || null,
        description: input.description || null,
        managerNotes: input.managerNotes || null,
        handedToCommerceAt,
        commerceReceiver: input.commerceReceiver || null,
        handedToAccountingAt,
        accountingReceiver: input.accountingReceiver || null,
        status: input.status,
        projectId: input.projectId || null,
      },
    });

    await logActivity(tx, {
      actorId,
      entityType: "INVOICE",
      entityId: inv.id,
      action: "CREATED",
      description: `ثبت فاکتور شماره ${inv.invoiceNumber} (${inv.vendor})`,
      newData: buildInvoiceSnapshot(inv),
    });

    return inv;
  });
}

export async function updateInvoice(
  actorId: string,
  id: string,
  input: InvoiceInput
) {
  const amount = parseIntegerToman(input.amountRaw);
  if (amount === null) throw new Error("مبلغ فاکتور نامعتبر است.");

  const issuedAt = input.issuedAt
    ? parseJalaliToUtc(input.issuedAt, "12:00")
    : null;
  const receivedAt = input.receivedAt
    ? (parseJalaliToUtc(input.receivedAt, "12:00") ?? new Date())
    : undefined;
  const handedToCommerceAt = input.handedToCommerceAt
    ? parseJalaliToUtc(input.handedToCommerceAt, "12:00")
    : null;
  const handedToAccountingAt = input.handedToAccountingAt
    ? parseJalaliToUtc(input.handedToAccountingAt, "12:00")
    : null;

  return db.$transaction(async (tx) => {
    const existing = await tx.invoice.findUnique({ where: { id } });
    if (!existing || existing.archivedAt) {
      throw new Error("فاکتور یافت نشد.");
    }

    const updated = await tx.invoice.update({
      where: { id },
      data: {
        invoiceNumber: input.invoiceNumber,
        vendor: input.vendor,
        deliveredBy: input.deliveredBy || null,
        issuedAt,
        ...(receivedAt ? { receivedAt } : {}),
        amount,
        currency: input.currency || "TOMAN",
        category: input.category || null,
        description: input.description || null,
        managerNotes: input.managerNotes || null,
        handedToCommerceAt,
        commerceReceiver: input.commerceReceiver || null,
        handedToAccountingAt,
        accountingReceiver: input.accountingReceiver || null,
        status: input.status,
        projectId: input.projectId || null,
      },
    });

    await logActivity(tx, {
      actorId,
      entityType: "INVOICE",
      entityId: updated.id,
      action: existing.status !== updated.status ? "STATUS_CHANGED" : "UPDATED",
      description:
        existing.status !== updated.status
          ? `تغییر وضعیت فاکتور «${updated.invoiceNumber}» به «${INVOICE_STATUS_LABELS[updated.status].label}»`
          : `ویرایش فاکتور شماره ${updated.invoiceNumber}`,
      oldData: buildInvoiceSnapshot(existing),
      newData: buildInvoiceSnapshot(updated),
    });

    return updated;
  });
}

export async function transitionInvoiceStatus(
  actorId: string,
  input: InvoiceTransitionInput
) {
  const handoverDate = input.handoverDate
    ? (parseJalaliToUtc(input.handoverDate, "12:00") ?? new Date())
    : new Date();

  return db.$transaction(async (tx) => {
    const existing = await tx.invoice.findUnique({
      where: { id: input.invoiceId },
    });
    if (!existing || existing.archivedAt) {
      throw new Error("فاکتور یافت نشد.");
    }

    const extraData: Prisma.InvoiceUpdateInput = {};
    if (input.status === "HANDED_TO_COMMERCE") {
      extraData.handedToCommerceAt = handoverDate;
      if (input.receiverName) extraData.commerceReceiver = input.receiverName;
    } else if (input.status === "HANDED_TO_ACCOUNTING") {
      extraData.handedToAccountingAt = handoverDate;
      if (input.receiverName) extraData.accountingReceiver = input.receiverName;
    }

    const updated = await tx.invoice.update({
      where: { id: existing.id },
      data: {
        status: input.status,
        ...(input.notes ? { managerNotes: input.notes } : {}),
        ...extraData,
      },
    });

    await logActivity(tx, {
      actorId,
      entityType: "INVOICE",
      entityId: updated.id,
      action: "HANDOVER_OR_STATUS",
      description: `تغییر وضعیت فاکتور ${updated.invoiceNumber} به «${INVOICE_STATUS_LABELS[updated.status].label}»${input.receiverName ? ` (تحویل‌گیرنده: ${input.receiverName})` : ""}`,
      oldData: buildInvoiceSnapshot(existing),
      newData: buildInvoiceSnapshot(updated),
    });

    return updated;
  });
}

export async function archiveInvoice(actorId: string, id: string) {
  return db.$transaction(async (tx) => {
    const existing = await tx.invoice.findUnique({ where: { id } });
    if (!existing || existing.archivedAt) {
      throw new Error("فاکتور یافت نشد.");
    }

    const updated = await tx.invoice.update({
      where: { id },
      data: { archivedAt: new Date() },
    });

    await logActivity(tx, {
      actorId,
      entityType: "INVOICE",
      entityId: updated.id,
      action: "DELETED",
      description: `حذف فاکتور شماره ${updated.invoiceNumber} (${updated.vendor})`,
      oldData: buildInvoiceSnapshot(existing),
    });

    return updated;
  });
}
