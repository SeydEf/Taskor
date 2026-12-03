import Link from "next/link";
import { db } from "@/lib/db";
import { formatJalaliDateTime, formatJalaliWeekday } from "@/lib/jalali";
import { toPersianDigits } from "@/lib/persian";
import { Badge, Card } from "@/components/ui/primitives";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const [
    projectCount,
    employeeCount,
    openTaskCount,
    equipmentCount,
    invoiceCount,
    recentLogs,
  ] = await Promise.all([
    db.project.count({ where: { archivedAt: null } }),
    db.employee.count({ where: { archivedAt: null, isActive: true } }),
    db.task.count({
      where: { archivedAt: null, status: { isCompleted: false } },
    }),
    db.equipment.count({ where: { archivedAt: null } }),
    db.invoice.count({ where: { archivedAt: null } }),
    db.activityLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 6,
      include: { actor: { select: { fullName: true } } },
    }),
  ]);

  const metrics = [
    { label: "پروژه‌های فعال", value: projectCount, href: "/projects" },
    { label: "نیروهای فعال", value: employeeCount, href: "/team" },
    { label: "تسک‌های باز", value: openTaskCount, href: "/tasks" },
    { label: "تجهیزات ثبت‌شده", value: equipmentCount, href: "/equipment" },
    { label: "فاکتورهای ثبت‌شده", value: invoiceCount, href: "/invoices" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            داشبورد مدیریتی
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {formatJalaliWeekday(new Date())}
          </p>
        </div>
        <Badge className="self-start bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
          فاز ۵: تجهیزات، QR و فاکتورها فعال
        </Badge>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {metrics.map((m) =>
          m.href ? (
            <Link key={m.label} href={m.href} className="block">
              <Card className="p-4 transition-colors hover:border-blue-300 dark:hover:border-blue-700">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {m.label}
                </p>
                <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
                  {toPersianDigits(m.value)}
                </p>
              </Card>
            </Link>
          ) : (
            <Card key={m.label} className="p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {m.label}
              </p>
              <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
                {toPersianDigits(m.value)}
              </p>
            </Card>
          )
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              آخرین فعالیت‌های ثبت‌شده
            </h2>
            <span className="text-xs text-slate-500">ActivityLog</span>
          </div>

          {recentLogs.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-6 text-center">
              هنوز فعالیتی ثبت نشده است.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {recentLogs.map((log) => (
                <li
                  key={log.id}
                  className="py-2.5 flex items-start justify-between gap-3 text-sm"
                >
                  <div className="min-w-0">
                    <p className="text-slate-800 dark:text-slate-200">
                      {log.description}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {log.actor?.fullName ?? "سیستم"} • {log.action}
                    </p>
                  </div>
                  <span className="shrink-0 text-xs text-slate-400">
                    {formatJalaliDateTime(log.createdAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-5 flex flex-col justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              دسترسی سریع عملیاتی
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-6">
              برد کانبان، ثبت سریع (+)، برنامه روزانه با تشخیص تداخل زمانی و تقویم شمسی اکنون آماده استفاده روزمره هستند.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/daily"
              className="inline-flex h-10 items-center rounded-xl bg-blue-600 px-4 text-sm font-medium text-white hover:bg-blue-700"
            >
              برنامه امروز
            </Link>
            <Link
              href="/tasks"
              className="inline-flex h-10 items-center rounded-xl bg-slate-100 px-4 text-sm font-medium text-slate-900 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-100"
            >
              برد کانبان
            </Link>
            <Link
              href="/calendar"
              className="inline-flex h-10 items-center rounded-xl bg-slate-100 px-4 text-sm font-medium text-slate-900 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-100"
            >
              تقویم شمسی
            </Link>
            <Link
              href="/capacity"
              className="inline-flex h-10 items-center rounded-xl bg-slate-100 px-4 text-sm font-medium text-slate-900 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-100"
            >
              ظرفیت نیروها
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
