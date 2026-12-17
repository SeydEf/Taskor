import type { EquipmentStatus, InvoiceStatus } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import {
  buildCsvBuffer,
  buildExcelBuffer,
  buildPdfBuffer,
  type ExportColumn,
} from "@/lib/export";
import {
  EQUIPMENT_EXPORT_OPTIONS,
  INVOICE_EXPORT_OPTIONS,
  REPORT_EMPLOYEE_EXPORT_OPTIONS,
  REPORT_EQUIPMENT_EXPORT_OPTIONS,
  REPORT_INVOICE_EXPORT_OPTIONS,
  REPORT_PROJECT_EXPORT_OPTIONS,
  resolveSelectedColumns,
} from "@/lib/export-columns";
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
  const formatParam = sp.get("format");
  const format =
    formatParam === "xlsx"
      ? "xlsx"
      : formatParam === "pdf"
        ? "pdf"
        : formatParam === "print"
          ? "print"
          : "csv";
  const colsParam = sp.get("cols");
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
    const allColumns: ExportColumn<Row>[] = [
      { key: "trackingCode", header: "کد رهگیری", width: 14, getValue: (r) => r.trackingCode },
      { key: "name", header: "نام تجهیز", width: 24, getValue: (r) => r.name },
      { key: "category", header: "دسته‌بندی", width: 15, getValue: (r) => r.category ?? "—" },
      {
        key: "brandModel",
        header: "برند / مدل",
        width: 18,
        getValue: (r) => [r.brand, r.model].filter(Boolean).join(" ") || "—",
      },
      { key: "serialNumber", header: "شماره سریال", width: 18, getValue: (r) => r.serialNumber ?? "—" },
      { key: "quantity", header: "تعداد", width: 8, isNumeric: true, getValue: (r) => r.quantity },
      {
        key: "status",
        header: "وضعیت",
        width: 16,
        getValue: (r) => EQUIPMENT_STATUS_LABELS[r.status].label,
      },
      { key: "storageLocation", header: "محل نگهداری", width: 18, getValue: (r) => r.storageLocation ?? "—" },
      {
        key: "receivedAt",
        header: "تاریخ ورود",
        width: 14,
        getValue: (r) => formatJalaliDate(r.receivedAt),
      },
      { key: "project", header: "پروژه", width: 20, getValue: (r) => r.project?.name ?? "—" },
      { key: "task", header: "تسک مرتبط", width: 20, getValue: (r) => r.task?.title ?? "—" },
      { key: "deliveredBy", header: "تحویل‌دهنده", width: 16, getValue: (r) => r.deliveredBy ?? "—" },
      { key: "receivedBy", header: "دریافت‌کننده", width: 16, getValue: (r) => r.receivedBy ?? "—" },
      { key: "appearanceCondition", header: "وضعیت ظاهری", width: 20, getValue: (r) => r.appearanceCondition ?? "—" },
      { key: "faultDescription", header: "شرح خرابی / توضیحات", width: 26, getValue: (r) => r.faultDescription ?? "—" },
    ];

    const columns = resolveSelectedColumns(
      allColumns,
      colsParam,
      EQUIPMENT_EXPORT_OPTIONS.filter((o) => o.defaultSelected).map((o) => o.key)
    );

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
    const allColumns: ExportColumn<Row>[] = [
      { key: "invoiceNumber", header: "شماره فاکتور", width: 14, getValue: (r) => r.invoiceNumber },
      { key: "vendor", header: "فروشنده", width: 22, getValue: (r) => r.vendor },
      {
        key: "amount",
        header: "مبلغ (تومان)",
        width: 16,
        isNumeric: true,
        getValue: (r) => Number(r.amount),
      },
      {
        key: "status",
        header: "وضعیت",
        width: 18,
        getValue: (r) => INVOICE_STATUS_LABELS[r.status].label,
      },
      { key: "deliveredBy", header: "تحویل‌دهنده", width: 16, getValue: (r) => r.deliveredBy ?? "—" },
      {
        key: "receivedAt",
        header: "تاریخ دریافت",
        width: 14,
        getValue: (r) => formatJalaliDate(r.receivedAt),
      },
      { key: "commerceReceiver", header: "تحویل بازرگانی", width: 16, getValue: (r) => r.commerceReceiver ?? "—" },
      { key: "accountingReceiver", header: "تحویل حسابداری", width: 16, getValue: (r) => r.accountingReceiver ?? "—" },
      { key: "project", header: "پروژه", width: 20, getValue: (r) => r.project?.name ?? "—" },
      {
        key: "issuedAt",
        header: "تاریخ صدور",
        width: 14,
        getValue: (r) => (r.issuedAt ? formatJalaliDate(r.issuedAt) : "—"),
      },
      { key: "category", header: "دسته‌بندی خرید", width: 16, getValue: (r) => r.category ?? "—" },
      {
        key: "handedToCommerceAt",
        header: "تاریخ تحویل به بازرگانی",
        width: 16,
        getValue: (r) => (r.handedToCommerceAt ? formatJalaliDate(r.handedToCommerceAt) : "—"),
      },
      {
        key: "handedToAccountingAt",
        header: "تاریخ تحویل به حسابداری",
        width: 16,
        getValue: (r) => (r.handedToAccountingAt ? formatJalaliDate(r.handedToAccountingAt) : "—"),
      },
      { key: "description", header: "شرح خرید", width: 24, getValue: (r) => r.description ?? "—" },
      { key: "managerNotes", header: "توضیحات مدیر", width: 24, getValue: (r) => r.managerNotes ?? "—" },
    ];

    const columns = resolveSelectedColumns(
      allColumns,
      colsParam,
      INVOICE_EXPORT_OPTIONS.filter((o) => o.defaultSelected).map((o) => o.key)
    );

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
      const allColumns: ExportColumn<Row>[] = [
        { key: "code", header: "کد پروژه", width: 14, getValue: (r) => r.code },
        { key: "name", header: "نام پروژه", width: 24, getValue: (r) => r.name },
        { key: "clientName", header: "کارفرما", width: 18, getValue: (r) => r.clientName },
        { key: "status", header: "وضعیت", width: 16, getValue: (r) => PROJECT_STATUS_LABELS[r.status].label },
        { key: "totalEvents", header: "کل برنامه‌ها", width: 12, isNumeric: true, getValue: (r) => r.totalEvents },
        { key: "completedEvents", header: "تکمیل‌شده", width: 10, isNumeric: true, getValue: (r) => r.completedEvents },
        { key: "overdueEvents", header: "عقب‌افتاده", width: 10, isNumeric: true, getValue: (r) => r.overdueEvents },
        { key: "completionRate", header: "پیشرفت (٪)", width: 10, isNumeric: true, getValue: (r) => r.completionRate },
        { key: "eventsInRange", header: "برنامه‌ها (بازه)", width: 12, isNumeric: true, getValue: (r) => r.eventsInRange },
        { key: "equipmentCount", header: "تجهیزات", width: 10, isNumeric: true, getValue: (r) => r.equipmentCount },
        { key: "invoiceCount", header: "فاکتورها", width: 10, isNumeric: true, getValue: (r) => r.invoiceCount },
      ];
      const columns = resolveSelectedColumns(
        allColumns,
        colsParam,
        REPORT_PROJECT_EXPORT_OPTIONS.filter((o) => o.defaultSelected).map((o) => o.key)
      );
      return respondWithExport(format, "report-projects", "گزارش فعالیت پروژه‌ها", rangeSubtitle, columns, reports.projectReports);
    }

    if (tab === "equipment") {
      type Row = (typeof reports.equipmentInRange)[number];
      const allColumns: ExportColumn<Row>[] = [
        { key: "trackingCode", header: "کد رهگیری", width: 14, getValue: (r) => r.trackingCode },
        { key: "name", header: "نام تجهیز", width: 24, getValue: (r) => r.name },
        { key: "status", header: "وضعیت", width: 16, getValue: (r) => EQUIPMENT_STATUS_LABELS[r.status].label },
        { key: "quantity", header: "تعداد", width: 10, isNumeric: true, getValue: (r) => r.quantity },
        { key: "receivedAt", header: "تاریخ ورود", width: 14, getValue: (r) => formatJalaliDate(r.receivedAt) },
        { key: "project", header: "پروژه", width: 20, getValue: (r) => r.project?.name ?? "—" },
        { key: "serialNumber", header: "شماره سریال", width: 18, getValue: (r) => r.serialNumber ?? "—" },
        { key: "storageLocation", header: "محل نگهداری", width: 18, getValue: (r) => r.storageLocation ?? "—" },
      ];
      const columns = resolveSelectedColumns(
        allColumns,
        colsParam,
        REPORT_EQUIPMENT_EXPORT_OPTIONS.filter((o) => o.defaultSelected).map((o) => o.key)
      );
      return respondWithExport(format, "report-equipment", "گزارش تجهیزات در بازه زمانی", rangeSubtitle, columns, reports.equipmentInRange);
    }

    if (tab === "invoices") {
      type Row = (typeof reports.invoicesInRange)[number];
      const allColumns: ExportColumn<Row>[] = [
        { key: "invoiceNumber", header: "شماره فاکتور", width: 14, getValue: (r) => r.invoiceNumber },
        { key: "vendor", header: "فروشنده", width: 22, getValue: (r) => r.vendor },
        { key: "amount", header: "مبلغ (تومان)", width: 16, isNumeric: true, getValue: (r) => Number(r.amount) },
        { key: "status", header: "وضعیت", width: 18, getValue: (r) => INVOICE_STATUS_LABELS[r.status].label },
        { key: "receivedAt", header: "تاریخ دریافت", width: 14, getValue: (r) => formatJalaliDate(r.receivedAt) },
        { key: "project", header: "پروژه", width: 20, getValue: (r) => r.project?.name ?? "—" },
        { key: "deliveredBy", header: "تحویل‌دهنده", width: 16, getValue: (r) => r.deliveredBy ?? "—" },
      ];
      const columns = resolveSelectedColumns(
        allColumns,
        colsParam,
        REPORT_INVOICE_EXPORT_OPTIONS.filter((o) => o.defaultSelected).map((o) => o.key)
      );
      return respondWithExport(format, "report-invoices", "گزارش فاکتورها در بازه زمانی", rangeSubtitle, columns, reports.invoicesInRange);
    }

    type Row = (typeof reports.employeeReports)[number];
    const allColumns: ExportColumn<Row>[] = [
      { key: "name", header: "نام نیرو", width: 22, getValue: (r) => r.name },
      { key: "isActive", header: "وضعیت", width: 12, getValue: (r) => (r.isActive ? "فعال" : "غیرفعال") },
      { key: "completedEvents", header: "برنامه انجام‌شده", width: 14, isNumeric: true, getValue: (r) => r.completedEvents },
      { key: "openEvents", header: "برنامه باز", width: 12, isNumeric: true, getValue: (r) => r.openEvents },
      { key: "overdueEvents", header: "عقب‌افتاده", width: 12, isNumeric: true, getValue: (r) => r.overdueEvents },
      { key: "scheduledEvents", header: "کل برنامه‌ها (بازه)", width: 14, isNumeric: true, getValue: (r) => r.scheduledEvents },
      { key: "scheduledHours", header: "ساعات برنامه‌ریزی‌شده", width: 18, isNumeric: true, getValue: (r) => r.scheduledHours },
    ];
    const columns = resolveSelectedColumns(
      allColumns,
      colsParam,
      REPORT_EMPLOYEE_EXPORT_OPTIONS.filter((o) => o.defaultSelected).map((o) => o.key)
    );
    return respondWithExport(format, "report-employees", "گزارش عملکرد و مشغله نیروها", rangeSubtitle, columns, reports.employeeReports);
  }

  return NextResponse.json({ error: "نوع خروجی پشتیبانی نمی‌شود." }, { status: 400 });
}

async function respondWithExport<T>(
  format: "csv" | "xlsx" | "pdf" | "print",
  baseName: string,
  title: string,
  subtitle: string,
  columns: ExportColumn<T>[],
  rows: T[]
) {
  if (format === "print") {
    return NextResponse.json({
      title,
      subtitle,
      headers: columns.map((c) => c.header),
      rows: rows.map((row) =>
        columns.map((c) => {
          const val = c.getValue(row);
          if (c.isNumeric && typeof val === "number") {
            return toPersianDigits(new Intl.NumberFormat("fa-IR").format(val));
          }
          return toPersianDigits(String(val));
        })
      ),
    });
  }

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
