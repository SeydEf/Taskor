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
  PROJECT_STATUS_LABELS,
} from "@/lib/labels";
import { toPersianDigits } from "@/lib/persian";
import { getSession } from "@/modules/auth/session";
import { listEquipment } from "@/modules/equipment/service";
import { listInvoices } from "@/modules/invoices/service";
import { getReportsData } from "@/modules/reports/service";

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

  if (entity === "reports") {
    const tab = sp.get("tab") || "employees";
    const dateFrom = sp.get("dateFrom") || undefined;
    const dateTo = sp.get("dateTo") || undefined;
    const reports = await getReportsData(dateFrom, dateTo);
    const rangeSubtitle = `بازه گزارش: ${toPersianDigits(reports.dateFrom)} تا ${toPersianDigits(reports.dateTo)}`;

    if (tab === "projects") {
      type Row = (typeof reports.projectReports)[number];
      const columns: ExportColumn<Row>[] = [
        { header: "کد پروژه", width: 14, getValue: (r) => r.code },
        { header: "نام پروژه", width: 24, getValue: (r) => r.name },
        { header: "وضعیت", width: 16, getValue: (r) => PROJECT_STATUS_LABELS[r.status].label },
        { header: "کل تسک‌ها", width: 10, isNumeric: true, getValue: (r) => r.totalTasks },
        { header: "تکمیل‌شده", width: 10, isNumeric: true, getValue: (r) => r.completedTasks },
        { header: "عقب‌افتاده", width: 10, isNumeric: true, getValue: (r) => r.overdueTasks },
        { header: "برنامه‌ها", width: 10, isNumeric: true, getValue: (r) => r.eventsInRange },
        { header: "تجهیزات", width: 10, isNumeric: true, getValue: (r) => r.equipmentCount },
        { header: "فاکتورها", width: 10, isNumeric: true, getValue: (r) => r.invoiceCount },
      ];
      return respondWithExport(format, "report-projects", "گزارش فعالیت پروژه‌ها", rangeSubtitle, columns, reports.projectReports);
    }

    if (tab === "equipment") {
      type Row = (typeof reports.equipmentInRange)[number];
      const columns: ExportColumn<Row>[] = [
        { header: "کد رهگیری", width: 14, getValue: (r) => r.trackingCode },
        { header: "نام تجهیز", width: 24, getValue: (r) => r.name },
        { header: "وضعیت", width: 16, getValue: (r) => EQUIPMENT_STATUS_LABELS[r.status].label },
        { header: "تعداد", width: 10, isNumeric: true, getValue: (r) => r.quantity },
        { header: "تاریخ ورود", width: 14, getValue: (r) => formatJalaliDate(r.receivedAt) },
        { header: "پروژه", width: 20, getValue: (r) => r.project?.name ?? "—" },
      ];
      return respondWithExport(format, "report-equipment", "گزارش تجهیزات در بازه زمانی", rangeSubtitle, columns, reports.equipmentInRange);
    }

    if (tab === "invoices") {
      type Row = (typeof reports.invoicesInRange)[number];
      const columns: ExportColumn<Row>[] = [
        { header: "شماره فاکتور", width: 14, getValue: (r) => r.invoiceNumber },
        { header: "فروشنده", width: 22, getValue: (r) => r.vendor },
        { header: "مبلغ (تومان)", width: 16, isNumeric: true, getValue: (r) => Number(r.amount) },
        { header: "وضعیت", width: 18, getValue: (r) => INVOICE_STATUS_LABELS[r.status].label },
        { header: "تاریخ دریافت", width: 14, getValue: (r) => formatJalaliDate(r.receivedAt) },
        { header: "پروژه", width: 20, getValue: (r) => r.project?.name ?? "—" },
      ];
      return respondWithExport(format, "report-invoices", "گزارش فاکتورها در بازه زمانی", rangeSubtitle, columns, reports.invoicesInRange);
    }

    type Row = (typeof reports.employeeReports)[number];
    const columns: ExportColumn<Row>[] = [
      { header: "نام نیرو", width: 22, getValue: (r) => r.name },
      { header: "وضعیت", width: 12, getValue: (r) => (r.isActive ? "فعال" : "غیرفعال") },
      { header: "تسک انجام‌شده", width: 14, isNumeric: true, getValue: (r) => r.completedTasks },
      { header: "تسک باز", width: 12, isNumeric: true, getValue: (r) => r.openTasks },
      { header: "عقب‌افتاده", width: 12, isNumeric: true, getValue: (r) => r.overdueTasks },
      { header: "تعداد برنامه‌ها", width: 14, isNumeric: true, getValue: (r) => r.scheduledEvents },
      { header: "ساعات برنامه‌ریزی‌شده", width: 18, isNumeric: true, getValue: (r) => r.scheduledHours },
    ];
    return respondWithExport(format, "report-employees", "گزارش عملکرد و مشغله نیروها", rangeSubtitle, columns, reports.employeeReports);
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
