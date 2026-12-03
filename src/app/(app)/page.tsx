import Link from "next/link";
import { AlertTriangle, Bell, Clock } from "lucide-react";
import {
  formatJalaliDate,
  formatJalaliWeekday,
  formatTehranTime,
} from "@/lib/jalali";
import {
  EQUIPMENT_STATUS_LABELS,
  INVOICE_STATUS_LABELS,
  PRIORITY_LABELS,
  PROJECT_STATUS_LABELS,
  SCHEDULE_STATUS_LABELS,
} from "@/lib/labels";
import { formatToman, toPersianDigits } from "@/lib/persian";
import { getDashboardData } from "@/modules/reports/dashboard";
import { ActivityFeed } from "@/components/shared/ActivityFeed";
import { Badge, Card } from "@/components/ui/primitives";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const data = await getDashboardData();
  const { counts } = data;

  const kpis = [
    { label: "تسک‌های باز", value: counts.openTaskCount, href: "/tasks", tone: "default" },
    {
      label: "در حال انجام",
      value: counts.inProgressTaskCount,
      href: data.inProgressStatusId
        ? `/tasks?statusId=${data.inProgressStatusId}`
        : "/tasks",
      tone: "blue",
    },
    {
      label: "تسک‌های عقب‌افتاده",
      value: counts.overdueTaskCount,
      href: "/tasks?overdue=1",
      tone: counts.overdueTaskCount > 0 ? "rose" : "default",
    },
    {
      label: "نزدیک به سررسید",
      value: counts.approachingDeadlineCount,
      href: `/tasks?deadlineFrom=${data.todayJalali}&deadlineTo=${data.threeDaysJalali}`,
      tone: counts.approachingDeadlineCount > 0 ? "amber" : "default",
    },
    { label: "برنامه‌های امروز", value: counts.todayEventCount, href: "/daily", tone: "blue" },
    { label: "نیروهای درگیر امروز", value: counts.engagedTodayCount, href: "/capacity", tone: "default" },
    {
      label: "برنامه‌های دارای تداخل",
      value: counts.conflictTodayCount,
      href: "/daily",
      tone: counts.conflictTodayCount > 0 ? "rose" : "emerald",
    },
    { label: "پروژه‌های فعال", value: counts.activeProjectCount, href: "/projects?status=ACTIVE", tone: "default" },
    { label: "تجهیزات در حال تعمیر", value: counts.inRepairEquipmentCount, href: "/equipment?status=IN_REPAIR", tone: "default" },
    {
      label: "تجهیزات آماده تحویل",
      value: counts.readyEquipmentCount,
      href: "/equipment?status=READY_FOR_DELIVERY",
      tone: counts.readyEquipmentCount > 0 ? "emerald" : "default",
    },
    {
      label: "فاکتورهای در انتظار تحویل",
      value: counts.pendingInvoiceCount,
      href: "/invoices?status=WAITING_COMMERCE",
      tone: counts.pendingInvoiceCount > 0 ? "amber" : "default",
    },
  ] as const;

  const liveAlerts: { text: string; href: string }[] = [];
  if (counts.conflictTodayCount > 0) {
    liveAlerts.push({
      text: `${toPersianDigits(counts.conflictTodayCount)} برنامه دارای تداخل زمانی در امروز`,
      href: "/daily",
    });
  }
  if (counts.overdueTaskCount > 0) {
    liveAlerts.push({
      text: `${toPersianDigits(counts.overdueTaskCount)} تسک عقب‌افتاده از سررسید`,
      href: "/tasks?overdue=1",
    });
  }
  if (counts.approachingDeadlineCount > 0) {
    liveAlerts.push({
      text: `${toPersianDigits(counts.approachingDeadlineCount)} تسک نزدیک به سررسید (تا ۳ روز آینده)`,
      href: `/tasks?deadlineFrom=${data.todayJalali}&deadlineTo=${data.threeDaysJalali}`,
    });
  }
  if (counts.readyEquipmentCount > 0) {
    liveAlerts.push({
      text: `${toPersianDigits(counts.readyEquipmentCount)} تجهیز آماده تحویل`,
      href: "/equipment?status=READY_FOR_DELIVERY",
    });
  }
  if (counts.pendingInvoiceCount > 0) {
    liveAlerts.push({
      text: `${toPersianDigits(counts.pendingInvoiceCount)} فاکتور در انتظار بررسی یا تحویل`,
      href: "/invoices",
    });
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            داشبورد مدیریتی
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {formatJalaliWeekday(new Date())}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/daily"
            className="inline-flex h-9 items-center rounded-xl bg-blue-600 px-3.5 text-xs font-medium text-white hover:bg-blue-700"
          >
            برنامه امروز
          </Link>
          <Link
            href="/tasks"
            className="inline-flex h-9 items-center rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            برد کانبان
          </Link>
          <Link
            href="/capacity"
            className="inline-flex h-9 items-center rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            ظرفیت نیروها
          </Link>
        </div>
      </div>

      {/* Live Operational Alerts */}
      {liveAlerts.length > 0 && (
        <Card className="p-3.5 border-amber-200 bg-amber-50/70 dark:border-amber-900/60 dark:bg-amber-950/30">
          <div className="flex items-start gap-2.5">
            <Bell className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
              <span className="font-bold text-amber-900 dark:text-amber-200">
                هشدارهای عملیاتی:
              </span>
              {liveAlerts.map((al) => (
                <Link
                  key={al.text}
                  href={al.href}
                  className="text-amber-800 hover:underline dark:text-amber-300 font-medium"
                >
                  • {al.text}
                </Link>
              ))}
            </div>
          </div>
        </Card>
      )}

      {/* 11 Clickable KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3">
        {kpis.map((k) => {
          const valColor =
            k.tone === "rose"
              ? "text-rose-600 dark:text-rose-400"
              : k.tone === "amber"
                ? "text-amber-600 dark:text-amber-400"
                : k.tone === "emerald"
                  ? "text-emerald-600 dark:text-emerald-400"
                  : k.tone === "blue"
                    ? "text-blue-600 dark:text-blue-400"
                    : "text-slate-900 dark:text-white";
          return (
            <Link key={k.label} href={k.href} className="block">
              <Card className="p-3.5 h-full transition-colors hover:border-blue-300 dark:hover:border-blue-700">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {k.label}
                </p>
                <p className={`mt-1.5 text-2xl font-bold ${valColor}`}>
                  {toPersianDigits(k.value)}
                </p>
              </Card>
            </Link>
          );
        })}
      </div>

      {/* Main Operational Row: Today's Schedule + Urgent Tasks */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              برنامه امروز
            </h2>
            <Link
              href="/daily"
              className="text-xs text-blue-600 hover:underline dark:text-blue-400"
            >
              مدیریت کامل روز
            </Link>
          </div>

          {data.todayEvents.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-400">
              برنامه‌ای برای امروز ثبت نشده است.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.todayEvents.map((ev) => {
                const st = SCHEDULE_STATUS_LABELS[ev.status];
                const hasConflict = data.conflictingEventIds.has(ev.id);
                return (
                  <li
                    key={ev.id}
                    className="py-2.5 flex items-start justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                          {ev.title}
                        </span>
                        {hasConflict && (
                          <AlertTriangle className="h-3.5 w-3.5 text-rose-500 shrink-0" />
                        )}
                      </div>
                      <p className="text-slate-500">
                        {ev.project ? `${ev.project.name} • ` : ""}
                        {ev.assignees
                          .map((a) => `${a.employee.firstName} ${a.employee.lastName}`)
                          .join("، ") || "بدون نیرو"}
                      </p>
                    </div>
                    <div className="shrink-0 flex flex-col items-end gap-1">
                      <Badge className={st.className}>{st.label}</Badge>
                      <span className="inline-flex items-center gap-1 text-slate-400">
                        <Clock className="h-3 w-3" />
                        {ev.startAt && ev.endAt
                          ? `${formatTehranTime(ev.startAt)}-${formatTehranTime(ev.endAt)}`
                          : "بدون ساعت"}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              تسک‌های فوری و نزدیک به سررسید
            </h2>
            <Link
              href="/tasks"
              className="text-xs text-blue-600 hover:underline dark:text-blue-400"
            >
              همه تسک‌ها
            </Link>
          </div>

          {data.urgentTasks.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-400">
              تسک فوری یا نزدیک به سررسید وجود ندارد.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.urgentTasks.map((t) => {
                const pr = PRIORITY_LABELS[t.priority];
                const isOverdue = Boolean(t.deadline && t.deadline < data.todayStart);
                return (
                  <li
                    key={t.id}
                    className="py-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <Link
                        href={`/tasks/${t.id}`}
                        className="font-semibold text-sm text-slate-900 hover:text-blue-600 dark:text-white block truncate"
                      >
                        {t.title}
                      </Link>
                      <p className="text-slate-500">
                        {t.project.name} • {t.status.name}
                      </p>
                    </div>
                    <div className="shrink-0 flex flex-col items-end gap-1">
                      <Badge className={pr.className}>{pr.label}</Badge>
                      {t.deadline && (
                        <span
                          className={
                            isOverdue ? "text-rose-600 font-semibold" : "text-slate-400"
                          }
                        >
                          {formatJalaliDate(t.deadline)}
                        </span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>

      {/* Status Summaries: Projects, Equipment, Invoices */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              وضعیت کلی پروژه‌ها
            </h3>
            <Link href="/projects" className="text-xs text-blue-600 hover:underline">
              مشاهده
            </Link>
          </div>
          {data.projectStatusGroups.length === 0 ? (
            <p className="text-xs text-slate-400 py-2">پروژه‌ای ثبت نشده است.</p>
          ) : (
            <div className="space-y-1.5 text-xs">
              {data.projectStatusGroups.map((g) => {
                const st = PROJECT_STATUS_LABELS[g.status];
                return (
                  <Link
                    key={g.status}
                    href={`/projects?status=${g.status}`}
                    className="flex items-center justify-between rounded-lg px-2 py-1 hover:bg-slate-50 dark:hover:bg-slate-800/50"
                  >
                    <Badge className={st.className}>{st.label}</Badge>
                    <span className="font-bold">{toPersianDigits(g._count._all)}</span>
                  </Link>
                );
              })}
            </div>
          )}
        </Card>

        <Card className="p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              وضعیت تجهیزات
            </h3>
            <Link href="/equipment" className="text-xs text-blue-600 hover:underline">
              مشاهده
            </Link>
          </div>
          {data.equipmentStatusGroups.length === 0 ? (
            <p className="text-xs text-slate-400 py-2">تجهیزی ثبت نشده است.</p>
          ) : (
            <div className="space-y-1.5 text-xs">
              {data.equipmentStatusGroups.map((g) => {
                const st = EQUIPMENT_STATUS_LABELS[g.status];
                return (
                  <Link
                    key={g.status}
                    href={`/equipment?status=${g.status}`}
                    className="flex items-center justify-between rounded-lg px-2 py-1 hover:bg-slate-50 dark:hover:bg-slate-800/50"
                  >
                    <Badge className={st.className}>{st.label}</Badge>
                    <span className="font-bold">{toPersianDigits(g._count._all)}</span>
                  </Link>
                );
              })}
            </div>
          )}
        </Card>

        <Card className="p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              وضعیت فاکتورها
            </h3>
            <Link href="/invoices" className="text-xs text-blue-600 hover:underline">
              مشاهده
            </Link>
          </div>
          {data.invoiceStatusGroups.length === 0 ? (
            <p className="text-xs text-slate-400 py-2">فاکتوری ثبت نشده است.</p>
          ) : (
            <div className="space-y-1.5 text-xs">
              {data.invoiceStatusGroups.map((g) => {
                const st = INVOICE_STATUS_LABELS[g.status];
                return (
                  <Link
                    key={g.status}
                    href={`/invoices?status=${g.status}`}
                    className="flex items-center justify-between rounded-lg px-2 py-1 hover:bg-slate-50 dark:hover:bg-slate-800/50"
                  >
                    <Badge className={st.className}>{st.label}</Badge>
                    <span className="font-semibold">
                      {toPersianDigits(g._count._all)} (
                      {formatToman(g._sum.amount ?? 0n)})
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      {/* Recent Activity */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            آخرین فعالیت‌های سامانه
          </h2>
          <Link
            href="/activity"
            className="text-xs text-blue-600 hover:underline dark:text-blue-400"
          >
            تاریخچه کامل عملیات
          </Link>
        </div>
        <ActivityFeed items={data.recentLogs} />
      </div>
    </div>
  );
}
