"use client";

import Link from "next/link";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type {
  EquipmentStatus,
  InvoiceStatus,
  ProjectStatus,
} from "@prisma/client";
import {
  EQUIPMENT_STATUS_LABELS,
  INVOICE_STATUS_LABELS,
  PROJECT_STATUS_LABELS,
} from "@/lib/labels";
import { formatToman, toPersianDigits } from "@/lib/persian";
import { useLiveFilters } from "@/lib/use-live-filters";
import { JalaliDatePicker } from "@/components/jalali/JalaliDatePicker";
import { ExportToolbar } from "@/components/shared/ExportToolbar";
import { Badge, Card } from "@/components/ui/primitives";

type ReportTab = "employees" | "projects" | "equipment" | "invoices";

interface ReportsWorkspaceProps {
  tab: ReportTab;
  dateFrom: string;
  dateTo: string;
  hasCustomDateRange?: boolean;
  employeeReports: {
    id: string;
    name: string;
    isActive: boolean;
    completedEvents: number;
    openEvents: number;
    overdueEvents: number;
    scheduledEvents: number;
    scheduledHours: number;
  }[];
  projectReports: {
    id: string;
    code: string;
    name: string;
    status: ProjectStatus;
    totalEvents: number;
    completedEvents: number;
    overdueEvents: number;
    completionRate: number;
    eventsInRange: number;
    equipmentCount: number;
    invoiceCount: number;
  }[];
  equipmentInRange: {
    id: string;
    trackingCode: string;
    name: string;
    status: EquipmentStatus;
    quantity: number;
    receivedAtLabel: string;
    projectName: string | null;
  }[];
  equipmentStatusSummary: { status: EquipmentStatus; count: number }[];
  movementsInRange: number;
  invoicesInRange: {
    id: string;
    invoiceNumber: string;
    vendor: string;
    amount: string;
    status: InvoiceStatus;
    receivedAtLabel: string;
    projectName: string | null;
  }[];
  invoiceSummary: {
    count: number;
    totalAmount: string;
    handedToCommerceCount: number;
    handedToAccountingCount: number;
  };
}

export function ReportsWorkspace({
  tab,
  dateFrom,
  dateTo,
  hasCustomDateRange = false,
  employeeReports,
  projectReports,
  equipmentInRange,
  equipmentStatusSummary,
  movementsInRange,
  invoicesInRange,
  invoiceSummary,
}: ReportsWorkspaceProps) {
  const liveFilters = useLiveFilters({
    basePath: "/reports",
    initialFilters: { dateFrom, dateTo },
    fixedParams: { tab },
  });
  function buildTabHref(nextTab: ReportTab) {
    const params = new URLSearchParams({
      tab: nextTab,
      dateFrom,
      dateTo,
    });
    return `/reports?${params.toString()}`;
  }

  const exportQuery = new URLSearchParams({
    tab,
    dateFrom,
    dateTo,
  }).toString();

  const employeeChartData = employeeReports.slice(0, 12).map((e) => ({
    name: e.name,
    "ساعات برنامه‌ریزی‌شده": e.scheduledHours,
    "برنامه‌های انجام‌شده": e.completedEvents,
  }));

  const projectChartData = projectReports.slice(0, 10).map((p) => ({
    name: p.code,
    "انجام‌شده": p.completedEvents,
    "عقب‌افتاده": p.overdueEvents,
    "کل برنامه‌ها": p.totalEvents,
  }));

  return (
    <div className="space-y-5">
      <div className="no-print flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            گزارش‌های مدیریتی و عملکرد
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            گزارش‌گیری بر اساس بازه تاریخ شمسی ({toPersianDigits(dateFrom)} تا{" "}
            {toPersianDigits(dateTo)})
          </p>
        </div>

        <ExportToolbar entity="reports" queryString={exportQuery} />
      </div>

      {/* Jalali Date Range Filter */}
      <Card className="no-print p-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-500 shrink-0">از تاریخ:</span>
              <JalaliDatePicker
                name="dateFrom"
                value={liveFilters.values.dateFrom}
                onChange={(v) => liveFilters.setImmediate("dateFrom", v)}
                className="w-44"
              />
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-500 shrink-0">تا تاریخ:</span>
              <JalaliDatePicker
                name="dateTo"
                value={liveFilters.values.dateTo}
                onChange={(v) => liveFilters.setImmediate("dateTo", v)}
                className="w-44"
              />
            </div>
          </div>
          {hasCustomDateRange && (
            <button
              type="button"
              onClick={liveFilters.clearFilters}
              className="text-xs text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 cursor-pointer"
            >
              پاک‌کردن فیلترها
            </button>
          )}
        </div>
      </Card>

      {/* Tabs */}
      <div className="no-print flex gap-1.5 overflow-x-auto pb-2 border-b border-slate-200 dark:border-slate-800">
        {(
          [
            ["employees", "عملکرد و مشغله نیروها"],
            ["projects", "فعالیت پروژه‌ها"],
            ["equipment", "تجهیزات و گردش"],
            ["invoices", "فاکتورها"],
          ] as const
        ).map(([key, label]) => (
          <Link
            key={key}
            href={buildTabHref(key)}
            className={`shrink-0 rounded-xl px-4 py-2 text-xs sm:text-sm font-medium transition-colors ${
              tab === key
                ? "bg-blue-600 text-white"
                : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            }`}
          >
            {label}
          </Link>
        ))}
      </div>

      {tab === "employees" && (
        <div className="space-y-4">
          {employeeChartData.length > 0 && (
            <Card className="p-4">
              <h2 className="text-sm font-bold mb-3">
                نمودار ساعات برنامه‌ریزی‌شده و برنامه‌های انجام‌شده نیروها
              </h2>
              <div className="h-72 w-full" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={employeeChartData}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                    <XAxis dataKey="name" fontSize={11} />
                    <YAxis fontSize={11} />
                    <Tooltip />
                    <Bar
                      dataKey="ساعات برنامه‌ریزی‌شده"
                      fill="#2563eb"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="برنامه‌های انجام‌شده"
                      fill="#10b981"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          )}

          <Card className="overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead className="border-b border-slate-200 bg-slate-50/70 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900/60">
                <tr>
                  <th className="px-4 py-3 font-medium">نام نیرو</th>
                  <th className="px-4 py-3 font-medium">برنامه انجام‌شده (بازه)</th>
                  <th className="px-4 py-3 font-medium">برنامه باز / در جریان</th>
                  <th className="px-4 py-3 font-medium">عقب‌افتاده</th>
                  <th className="px-4 py-3 font-medium">کل برنامه‌ها (بازه)</th>
                  <th className="px-4 py-3 font-medium">ساعات برنامه‌ریزی‌شده</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {employeeReports.map((e) => (
                  <tr key={e.id}>
                    <td className="px-4 py-3 font-semibold">{e.name}</td>
                    <td className="px-4 py-3 text-emerald-600 font-medium">
                      {toPersianDigits(e.completedEvents)}
                    </td>
                    <td className="px-4 py-3">{toPersianDigits(e.openEvents)}</td>
                    <td className="px-4 py-3 text-rose-600">
                      {toPersianDigits(e.overdueEvents)}
                    </td>
                    <td className="px-4 py-3">{toPersianDigits(e.scheduledEvents)}</td>
                    <td className="px-4 py-3 font-semibold text-blue-600">
                      {toPersianDigits(e.scheduledHours)} ساعت
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
      )}

      {tab === "projects" && (
        <div className="space-y-4">
          {projectChartData.length > 0 && (
            <Card className="p-4">
              <h2 className="text-sm font-bold mb-3">
                وضعیت برنامه‌های اجرایی پروژه‌ها
              </h2>
              <div className="h-72 w-full" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={projectChartData}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                    <XAxis dataKey="name" fontSize={11} />
                    <YAxis fontSize={11} />
                    <Tooltip />
                    <Bar dataKey="کل برنامه‌ها" fill="#64748b" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="انجام‌شده" fill="#10b981" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="عقب‌افتاده" fill="#ef4444" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          )}

          <Card className="overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead className="border-b border-slate-200 bg-slate-50/70 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900/60">
                <tr>
                  <th className="px-4 py-3 font-medium">کد</th>
                  <th className="px-4 py-3 font-medium">پروژه</th>
                  <th className="px-4 py-3 font-medium">وضعیت</th>
                  <th className="px-4 py-3 font-medium">کل برنامه‌ها</th>
                  <th className="px-4 py-3 font-medium">تکمیل‌شده</th>
                  <th className="px-4 py-3 font-medium">عقب‌افتاده</th>
                  <th className="px-4 py-3 font-medium">پیشرفت</th>
                  <th className="px-4 py-3 font-medium">برنامه‌ها (بازه)</th>
                  <th className="px-4 py-3 font-medium">تجهیز / فاکتور</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {projectReports.map((p) => {
                  const st = PROJECT_STATUS_LABELS[p.status];
                  return (
                    <tr key={p.id}>
                      <td className="px-4 py-3 font-mono text-xs">{p.code}</td>
                      <td className="px-4 py-3 font-semibold">
                        <Link href={`/projects/${p.id}`} className="hover:text-blue-600">
                          {p.name}
                        </Link>
                      </td>
                      <td className="px-4 py-3">
                        <Badge className={st.className}>{st.label}</Badge>
                      </td>
                      <td className="px-4 py-3">{toPersianDigits(p.totalEvents)}</td>
                      <td className="px-4 py-3 text-emerald-600">
                        {toPersianDigits(p.completedEvents)}
                      </td>
                      <td className="px-4 py-3 text-rose-600">
                        {toPersianDigits(p.overdueEvents)}
                      </td>
                      <td className="px-4 py-3 font-semibold">
                        {toPersianDigits(p.completionRate)}٪
                      </td>
                      <td className="px-4 py-3">{toPersianDigits(p.eventsInRange)}</td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {toPersianDigits(p.equipmentCount)} تجهیز •{" "}
                        {toPersianDigits(p.invoiceCount)} فاکتور
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>
        </div>
      )}

      {tab === "equipment" && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Card className="p-4">
              <p className="text-xs text-slate-500">ورود تجهیز در بازه</p>
              <p className="mt-1 text-xl font-bold">
                {toPersianDigits(equipmentInRange.length)} مورد
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-slate-500">گردش ثبت‌شده در بازه</p>
              <p className="mt-1 text-xl font-bold text-blue-600">
                {toPersianDigits(movementsInRange)} رویداد
              </p>
            </Card>
            {equipmentStatusSummary.slice(0, 2).map((s) => (
              <Card key={s.status} className="p-4">
                <p className="text-xs text-slate-500">
                  موجودی: {EQUIPMENT_STATUS_LABELS[s.status].label}
                </p>
                <p className="mt-1 text-xl font-bold">
                  {toPersianDigits(s.count)}
                </p>
              </Card>
            ))}
          </div>

          <Card className="overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead className="border-b border-slate-200 bg-slate-50/70 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900/60">
                <tr>
                  <th className="px-4 py-3 font-medium">کد رهگیری</th>
                  <th className="px-4 py-3 font-medium">نام تجهیز</th>
                  <th className="px-4 py-3 font-medium">تعداد</th>
                  <th className="px-4 py-3 font-medium">وضعیت</th>
                  <th className="px-4 py-3 font-medium">تاریخ ورود</th>
                  <th className="px-4 py-3 font-medium">پروژه</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {equipmentInRange.map((eq) => (
                  <tr key={eq.id}>
                    <td className="px-4 py-3 font-mono text-xs">{eq.trackingCode}</td>
                    <td className="px-4 py-3 font-semibold">
                      <Link href={`/equipment/${eq.id}`} className="hover:text-blue-600">
                        {eq.name}
                      </Link>
                    </td>
                    <td className="px-4 py-3">{toPersianDigits(eq.quantity)}</td>
                    <td className="px-4 py-3">
                      <Badge className={EQUIPMENT_STATUS_LABELS[eq.status].className}>
                        {EQUIPMENT_STATUS_LABELS[eq.status].label}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {eq.receivedAtLabel}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {eq.projectName ?? "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
      )}

      {tab === "invoices" && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Card className="p-4">
              <p className="text-xs text-slate-500">فاکتورهای دریافتی بازه</p>
              <p className="mt-1 text-xl font-bold">
                {toPersianDigits(invoiceSummary.count)} عدد
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-slate-500">جمع کل مبلغ</p>
              <p className="mt-1 text-lg font-bold text-blue-600">
                {formatToman(BigInt(invoiceSummary.totalAmount))}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-slate-500">تحویل به بازرگانی</p>
              <p className="mt-1 text-xl font-bold">
                {toPersianDigits(invoiceSummary.handedToCommerceCount)}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-slate-500">تحویل به حسابداری</p>
              <p className="mt-1 text-xl font-bold text-emerald-600">
                {toPersianDigits(invoiceSummary.handedToAccountingCount)}
              </p>
            </Card>
          </div>

          <Card className="overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead className="border-b border-slate-200 bg-slate-50/70 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900/60">
                <tr>
                  <th className="px-4 py-3 font-medium">شماره فاکتور</th>
                  <th className="px-4 py-3 font-medium">فروشنده</th>
                  <th className="px-4 py-3 font-medium">مبلغ</th>
                  <th className="px-4 py-3 font-medium">وضعیت</th>
                  <th className="px-4 py-3 font-medium">تاریخ دریافت</th>
                  <th className="px-4 py-3 font-medium">پروژه</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {invoicesInRange.map((inv) => (
                  <tr key={inv.id}>
                    <td className="px-4 py-3 font-mono text-xs">
                      {toPersianDigits(inv.invoiceNumber)}
                    </td>
                    <td className="px-4 py-3 font-semibold">
                      <Link href={`/invoices/${inv.id}`} className="hover:text-blue-600">
                        {inv.vendor}
                      </Link>
                    </td>
                    <td className="px-4 py-3 font-semibold">
                      {formatToman(BigInt(inv.amount))}
                    </td>
                    <td className="px-4 py-3">
                      <Badge className={INVOICE_STATUS_LABELS[inv.status].className}>
                        {INVOICE_STATUS_LABELS[inv.status].label}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {inv.receivedAtLabel}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {inv.projectName ?? "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
      )}
    </div>
  );
}
