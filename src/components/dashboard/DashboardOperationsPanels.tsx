"use client";

import Link from "next/link";
import { AlertTriangle, CalendarCheck2, Clock, Flame } from "lucide-react";
import type { DashboardPayload } from "@/modules/reports/dashboard";
import { PRIORITY_LABELS, SCHEDULE_STATUS_LABELS } from "@/lib/labels";
import { toPersianDigits } from "@/lib/persian";
import { cn } from "@/lib/utils";
import { ActivityFeed, type ActivityFeedItem } from "@/components/shared/ActivityFeed";
import { Badge, Card } from "@/components/ui/primitives";

const DAY_START_MIN = 8 * 60; // 08:00
const DAY_END_MIN = 20 * 60; // 20:00
const DAY_SPAN_MIN = DAY_END_MIN - DAY_START_MIN;

export function DashboardOperationsPanels({
  data,
}: {
  data: DashboardPayload;
}) {
  const timedEvents = data.todayEvents.filter(
    (e) => e.startMinutes !== null && e.endMinutes !== null
  );
  const untimedEvents = data.todayEvents.filter(
    (e) => e.startMinutes === null || e.endMinutes === null
  );

  const activityItems: ActivityFeedItem[] = data.recentLogs.map((l) => ({
    ...l,
    createdAt: new Date(l.createdAt),
  }));

  return (
    <div className="space-y-4">
      {/* Today's Hourly Schedule Timeline + Urgent Tasks */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Today's Schedule */}
        <Card className="p-4 sm:p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400">
                <CalendarCheck2 className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  تایم‌لاین برنامه امروز
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {toPersianDigits(data.todayEvents.length)} برنامه •{" "}
                  {toPersianDigits(data.counts.engagedTodayCount)} نیروی درگیر
                </p>
              </div>
            </div>
            <Link
              href="/daily"
              className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
            >
              مدیریت کامل روز
            </Link>
          </div>

          {data.todayEvents.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-400">
              برنامه‌ای برای امروز ثبت نشده است.
            </p>
          ) : (
            <div className="space-y-3">
              {/* Visual 08:00 - 20:00 Hourly Track */}
              {timedEvents.length > 0 && (
                <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 space-y-2 dark:border-slate-800 dark:bg-slate-800/40">
                  <div
                    className="flex justify-between text-[10px] font-medium text-slate-400"
                    dir="ltr"
                  >
                    <span>۰۸:۰۰</span>
                    <span>۱۱:۰۰</span>
                    <span>۱۴:۰۰</span>
                    <span>۱۷:۰۰</span>
                    <span>۲۰:۰۰</span>
                  </div>
                  <div className="space-y-1.5" dir="ltr">
                    {timedEvents.slice(0, 6).map((ev) => {
                      const start = Math.max(
                        DAY_START_MIN,
                        ev.startMinutes ?? DAY_START_MIN
                      );
                      const end = Math.min(
                        DAY_END_MIN,
                        Math.max(start + 30, ev.endMinutes ?? start + 60)
                      );
                      const leftPct = ((start - DAY_START_MIN) / DAY_SPAN_MIN) * 100;
                      const widthPct = Math.max(
                        8,
                        ((end - start) / DAY_SPAN_MIN) * 100
                      );
                      return (
                        <div
                          key={`bar-${ev.id}`}
                          className="relative h-6 rounded-md bg-slate-200/70 dark:bg-slate-800"
                        >
                          <div
                            className={cn(
                              "absolute top-0.5 bottom-0.5 rounded px-2 flex items-center justify-between text-[10px] font-semibold text-white truncate",
                              ev.hasConflict
                                ? "bg-rose-500"
                                : ev.status === "COMPLETED"
                                  ? "bg-emerald-500"
                                  : ev.status === "IN_PROGRESS"
                                    ? "bg-amber-500"
                                    : "bg-blue-600"
                            )}
                            style={{
                              left: `${leftPct}%`,
                              width: `${widthPct}%`,
                            }}
                            title={`${ev.title} (${toPersianDigits(ev.startTimeLabel ?? "")} - ${toPersianDigits(ev.endTimeLabel ?? "")})`}
                          >
                            <span className="truncate" dir="rtl">
                              {ev.title}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Detailed Event List */}
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.todayEvents.map((ev) => {
                  const st = SCHEDULE_STATUS_LABELS[ev.status];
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
                          {ev.hasConflict && (
                            <span className="inline-flex items-center gap-0.5 rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-700 dark:bg-rose-500/20 dark:text-rose-300 shrink-0">
                              <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                              تداخل
                            </span>
                          )}
                        </div>
                        <p className="text-slate-500 dark:text-slate-400">
                          {ev.projectName ? `${ev.projectName} • ` : ""}
                          {ev.assignees.map((a) => a.name).join("، ") || "بدون نیرو"}
                        </p>
                      </div>
                      <div className="shrink-0 flex flex-col items-end gap-1">
                        <Badge className={st.className}>{st.label}</Badge>
                        {ev.startTimeLabel && ev.endTimeLabel ? (
                          <span
                            className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400"
                            dir="ltr"
                          >
                            <Clock className="h-3 w-3" aria-hidden="true" />
                            {toPersianDigits(ev.startTimeLabel)}-
                            {toPersianDigits(ev.endTimeLabel)}
                          </span>
                        ) : (
                          untimedEvents.length > 0 && (
                            <span className="text-[10px] text-slate-400">
                              بدون ساعت ثابت
                            </span>
                          )
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </Card>

        {/* Urgent & Approaching Tasks */}
        <Card className="p-4 sm:p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400">
                <Flame className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  تسک‌های فوری و نزدیک به سررسید
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {toPersianDigits(data.counts.overdueTaskCount)} عقب‌افتاده •{" "}
                  {toPersianDigits(data.counts.approachingDeadlineCount)} تا ۳ روز آینده
                </p>
              </div>
            </div>
            <Link
              href="/tasks"
              className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
            >
              همه تسک‌ها
            </Link>
          </div>

          {data.urgentTasks.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-400">
              تسک فوری یا نزدیک به سررسید وجود ندارد.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.urgentTasks.map((t) => {
                const pr = PRIORITY_LABELS[t.priority];
                return (
                  <li
                    key={t.id}
                    className="py-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <Link
                        href={`/tasks/${t.id}`}
                        className="font-semibold text-sm text-slate-900 hover:text-blue-600 dark:text-white dark:hover:text-blue-400 block truncate"
                      >
                        {t.title}
                      </Link>
                      <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                        <span>{t.projectName}</span>
                        <span>•</span>
                        <span className="inline-flex items-center gap-1">
                          <span
                            className="h-1.5 w-1.5 rounded-full"
                            style={{ backgroundColor: t.statusColor }}
                          />
                          {t.statusName}
                        </span>
                      </div>
                    </div>
                    <div className="shrink-0 flex flex-col items-end gap-1">
                      <Badge className={pr.className}>{pr.label}</Badge>
                      {t.deadlineJalali && (
                        <span
                          className={
                            t.isOverdue
                              ? "text-rose-600 dark:text-rose-400 font-bold"
                              : "text-slate-400"
                          }
                        >
                          {t.isOverdue ? "تأخیر: " : ""}
                          {t.deadlineJalali}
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

      {/* Recent Activity */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            آخرین فعالیت‌های سامانه
          </h2>
          <Link
            href="/activity"
            className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
          >
            تاریخچه کامل عملیات
          </Link>
        </div>
        <ActivityFeed items={activityItems} />
      </div>
    </div>
  );
}
