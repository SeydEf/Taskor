import type { EquipmentStatus, InvoiceStatus } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import {
  buildCsvBuffer,
  buildExcelBuffer,
  buildPdfBuffer,
  type ExportColumn,
} from "@/lib/export";
import { formatJalaliDate } from "@/lib/jalali";
import {
  EQUIPMENT_STATUS_LABELS,
  INVOICE_STATUS_LABELS,
} from "@/lib/labels";
import { toPersianDigits } from "@/lib/persian";
import { getSession } from "@/modules/auth/session";
import { listEquipment } from "@/modules/equipment/service";
import { listInvoices } from "@/modules/invoices/service";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ entity: string }> }
) {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") {
    return NextResponse.json({ error: "احراز هویت الزامی است." }, { status: 401 });
  }

  const { entity } = await params;
  const sp = request.nextUrl.searchParams;
  const format = sp.get("format") === "xlsx"
    ? "xlsx"
    : sp.get("format") === "pdf"
      ? "pdf"
      : "csv";
  const todayStr = formatJalaliDate(new Date());

  if (entity === "equipment") {
    const result = await listEquipment({
      search: sp.get("q")?.trim() ?? "",
      status: (sp.get("status") as EquipmentStatus | "ALL") || "ALL",
      category: sp.get("category") || "",
      projectId: sp.get("projectId") || "",
      page: 1,
      pageSize: 5000,
    });

    type Row = (typeof result.items)[number];
    const columns: ExportColumn<Row>[] = [
      { header: "کد رهگیری", width: 14, getValue: (r) => r.trackingCode },
      { header: "نام تجهیز", width: 24, getValue: (r) => r.name },
      { header: "دسته‌بندی", width: 15, getValue: (r) => r.category ?? "—" },
      {
        header: "برند / مدل",
        width: 18,
        getValue: (r) => [r.brand, r.model].filter(Boolean).join(" ") || "—",
      },
      { header: "شماره سریال", width: 18, getValue: (r) => r.serialNumber ?? "—" },
      { header: "تعداد", width: 8, isNumeric: true, getValue: (r) => r.quantity },
      {
        header: "وضعیت",
        width: 16,
        getValue: (r) => EQUIPMENT_STATUS_LABELS[r.status].label,
      },
      { header: "محل نگهداری", width: 18, getValue: (r) => r.storageLocation ?? "—" },
      {
        header: "تاریخ ورود",
        width: 14,
        getValue: (r) => formatJalaliDate(r.receivedAt),
      },
      { header: "پروژه", width: 20, getValue: (r) => r.project?.name ?? "—" },
    ];

    return respondWithExport(
      format,
      "equipment",
      "فهرست تجهیزات و تعمیرات",
      `تاریخ گزارش: ${todayStr} • تعداد: ${toPersianDigits(result.items.length)}`,
      columns,
      result.items
    );
  }

  if (entity === "invoices") {
    const result = await listInvoices({
      search: sp.get("q")?.trim() ?? "",
      status: (sp.get("status") as InvoiceStatus | "ALL") || "ALL",
      vendor: sp.get("vendor")?.trim() ?? "",
      deliveredBy: sp.get("deliveredBy")?.trim() ?? "",
      projectId: sp.get("projectId") || "",
      dateFrom: sp.get("dateFrom") || "",
      dateTo: sp.get("dateTo") || "",
      minAmount: sp.get("minAmount") || "",
      maxAmount: sp.get("maxAmount") || "",
      page: 1,
      pageSize: 5000,
    });

    type Row = (typeof result.items)[number];
    const columns: ExportColumn<Row>[] = [
      { header: "شماره فاکتور", width: 14, getValue: (r) => r.invoiceNumber },
      { header: "فروشنده", width: 22, getValue: (r) => r.vendor },
      {
        header: "مبلغ (تومان)",
        width: 16,
        isNumeric: true,
        getValue: (r) => Number(r.amount),
      },
      {
        header: "وضعیت",
        width: 18,
        getValue: (r) => INVOICE_STATUS_LABELS[r.status].label,
      },
      { header: "تحویل‌دهنده", width: 16, getValue: (r) => r.deliveredBy ?? "—" },
      {
        header: "تاریخ دریافت",
        width: 14,
        getValue: (r) => formatJalaliDate(r.receivedAt),
      },
      { header: "تحویل بازرگانی", width: 16, getValue: (r) => r.commerceReceiver ?? "—" },
      { header: "تحویل حسابداری", width: 16, getValue: (r) => r.accountingReceiver ?? "—" },
      { header: "پروژه", width: 20, getValue: (r) => r.project?.name ?? "—" },
    ];

    return respondWithExport(
      format,
      "invoices",
      "گزارش فاکتورها و اسناد خرید",
      `تاریخ گزارش: ${todayStr} • تعداد: ${toPersianDigits(result.items.length)}`,
      columns,
      result.items
    );
  }

  return NextResponse.json({ error: "نوع خروجی پشتیبانی نمی‌شود." }, { status: 400 });
}

async function respondWithExport<T>(
  format: "csv" | "xlsx" | "pdf",
  baseName: string,
  title: string,
  subtitle: string,
  columns: ExportColumn<T>[],
  rows: T[]
) {
  if (format === "xlsx") {
    const buffer = await buildExcelBuffer(title, columns, rows);
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${baseName}.xlsx"`,
      },
    });
  }

  if (format === "pdf") {
    const buffer = await buildPdfBuffer(title, subtitle, columns, rows);
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${baseName}.pdf"`,
      },
    });
  }

  const buffer = buildCsvBuffer(columns, rows);
  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${baseName}.csv"`,
    },
  });
}
