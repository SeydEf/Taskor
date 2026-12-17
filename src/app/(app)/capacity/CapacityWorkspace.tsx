"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Plus,
} from "lucide-react";
import { minutesToTimeString } from "@/lib/labels";
import { toPersianDigits } from "@/lib/persian";
import { useLiveFilters } from "@/lib/use-live-filters";
import type { EmployeeWeeklyCapacityRow } from "@/modules/capacity/service";
import { JalaliDatePicker } from "@/components/jalali/JalaliDatePicker";
import { Badge, Card, Select } from "@/components/ui/primitives";
import { EmptyState } from "@/components/shared/EmptyState";
import {
  ScheduleEventModal,
  type EditableScheduleEvent,
} from "@/components/shared/ScheduleEventModal";
import type { LookupOption } from "@/components/shared/TaskFormModal";

interface WeekDayHeader {
  jalaliKey: string;
  jalaliDisplay: string;
  weekdayLabel: string;
}

interface CapacityWorkspaceProps {
  currentJalali: string;
  todayJalali: string;
  prevWeekJalali: string;
  nextWeekJalali: string;
  weekDays: WeekDayHeader[];
  rows: EmployeeWeeklyCapacityRow[];
  projects: LookupOption[];
  employees: LookupOption[];
  teams: LookupOption[];
  filters: {
    employeeId: string;
    teamId: string;
  };
}

function formatHoursCompact(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (m === 0) return `${toPersianDigits(h)} س`;
  return `${toPersianDigits(h)}:${toPersianDigits(String(m).padStart(2, "0"))}`;
}

export function CapacityWorkspace({
  currentJalali,
  todayJalali,
  prevWeekJalali,
  nextWeekJalali,
  weekDays,
  rows,
  projects,
  employees,
  teams,
  filters,
}: CapacityWorkspaceProps) {
  const router = useRouter();
  const [modal, setModal] = useState<{
    open: boolean;
    initial?: Partial<EditableScheduleEvent>;
  }>({ open: false });

  const liveFilters = useLiveFilters({
    basePath: "/capacity",
    initialFilters: filters,
    fixedParams: { date: currentJalali },
  });

  function buildWeekHref(dateStr: string) {
    const params = new URLSearchParams();
    params.set("date", dateStr);
    if (filters.employeeId) params.set("employeeId", filters.employeeId);
    if (filters.teamId) params.set("teamId", filters.teamId);
    return `/capacity?${params.toString()}`;
  }

  function openAssignForCell(
    employeeId: string,
    jalaliKey: string,
    firstFreeSlot?: { startMin: number; endMin: number }
  ) {
    const startMin = firstFreeSlot?.startMin ?? 9 * 60;
    const endMin = firstFreeSlot
      ? Math.min(firstFreeSlot.endMin, startMin + 120)
      : 11 * 60;
    setModal({
      open: true,
      initial: {
        eventDateJalali: jalaliKey,
        assigneeIds: [employeeId],
        hasTime: true,
        startTime: minutesToTimeString(startMin),
        endTime: minutesToTimeString(endMin > startMin ? endMin : startMin + 60),
      },
    });
  }

  const totalWeeklyCapacity = rows.reduce(
    (sum, r) => sum + r.weeklyCapacityMinutes,
    0
  );
  const totalWeeklyScheduled = rows.reduce(
    (sum, r) => sum + r.weeklyScheduledMinutes,
    0
  );
  const employeesWithConflicts = rows.filter(
    (r) => r.conflictDaysCount > 0
  ).length;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            مدیریت ظرفیت و مشغله نیروها
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            محاسبه دقیق ساعات برنامه‌ریزی‌شده، زمان‌های آزاد و تداخل‌ها بر اساس تقویم اجرایی
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
            <Link
              href={buildWeekHref(prevWeekJalali)}
              className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ChevronRight className="h-4 w-4" />
              <span>هفته قبل</span>
            </Link>
            <Link
              href={buildWeekHref(todayJalali)}
              className="inline-flex h-8 items-center rounded-lg px-3 text-xs font-semibold text-blue-600 hover:bg-blue-50 dark:text-blue-400"
            >
              هفته جاری
            </Link>
            <Link
              href={buildWeekHref(nextWeekJalali)}
              className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <span>هفته بعد</span>
              <ChevronLeft className="h-4 w-4" />
            </Link>
          </div>

          <div className="w-40">
            <JalaliDatePicker
              value={currentJalali}
              onChange={(val) => {
                if (val) router.push(buildWeekHref(val));
              }}
            />
          </div>
        </div>
      </div>

      {/* Summary & Filters */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="p-3.5">
          <p className="text-xs text-slate-500">نیروهای نمایش‌داده‌شده</p>
          <p className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
            {toPersianDigits(rows.length)} نفر
          </p>
        </Card>
        <Card className="p-3.5">
          <p className="text-xs text-slate-500">ظرفیت کل هفته</p>
          <p className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
            {formatHoursCompact(totalWeeklyCapacity)}
          </p>
        </Card>
        <Card className="p-3.5">
          <p className="text-xs text-slate-500">ساعات برنامه‌ریزی‌شده</p>
          <p className="mt-1 text-xl font-bold text-blue-600 dark:text-blue-400">
            {formatHoursCompact(totalWeeklyScheduled)}
          </p>
        </Card>
        <Card className="p-3.5">
          <p className="text-xs text-slate-500">نیروهای دارای تداخل</p>
          <p
            className={`mt-1 text-xl font-bold ${
              employeesWithConflicts > 0
                ? "text-rose-600 dark:text-rose-400"
                : "text-emerald-600 dark:text-emerald-400"
            }`}
          >
            {toPersianDigits(employeesWithConflicts)} نفر
          </p>
        </Card>
      </div>

      <Card className="p-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <Select
            name="employeeId"
            value={liveFilters.values.employeeId}
            onChange={(e) =>
              liveFilters.setImmediate("employeeId", e.target.value)
            }
          >
            <option value="">مشاهده همه نیروها</option>
            {employees.map((e) => (
              <option key={e.id} value={e.id}>
                {e.label}
              </option>
            ))}
          </Select>
          <Select
            name="teamId"
            value={liveFilters.values.teamId}
            onChange={(e) => liveFilters.setImmediate("teamId", e.target.value)}
          >
            <option value="">همه تیم‌ها</option>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </Select>
        </div>
        {liveFilters.hasActiveFilters && (
          <div className="mt-2 flex justify-end">
            <button
              type="button"
              onClick={liveFilters.clearFilters}
              className="text-xs text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 cursor-pointer"
            >
              پاک‌کردن فیلترها
            </button>
          </div>
        )}
      </Card>

      {rows.length === 0 ? (
        <EmptyState
          title="نیروی فعالی یافت نشد"
          description="برای بررسی ظرفیت هفتگی، ابتدا در بخش افراد و تیم‌ها نیروهای فعال را تعریف کنید."
          action={
            <Link
              href="/team"
              className="inline-flex h-10 items-center rounded-xl bg-blue-600 px-4 text-sm font-medium text-white hover:bg-blue-700"
            >
              مدیریت افراد و تیم‌ها
            </Link>
          }
        />
      ) : (
        <>
          {/* Desktop Weekly Matrix */}
          <Card className="hidden xl:block overflow-x-auto">
            <table className="w-full text-xs text-right border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 dark:border-slate-800 dark:bg-slate-900/70">
                  <th className="p-3 font-bold text-slate-700 dark:text-slate-200 w-56">
                    نیرو و شاخص‌ها
                  </th>
                  {weekDays.map((d) => {
                    const isToday = d.jalaliKey === todayJalali;
                    return (
                      <th
                        key={d.jalaliKey}
                        className={`p-2.5 font-semibold min-w-36 border-s border-slate-100 dark:border-slate-800 ${
                          isToday
                            ? "bg-blue-50/70 text-blue-700 dark:bg-blue-950/30 dark:text-blue-300"
                            : "text-slate-600 dark:text-slate-300"
                        }`}
                      >
                        <Link
                          href={`/daily?date=${d.jalaliKey}`}
                          className="hover:underline block"
                        >
                          <div>{d.weekdayLabel}</div>
                          <div className="text-[11px] font-normal opacity-80">
                            {d.jalaliDisplay}
                          </div>
                        </Link>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {rows.map((row) => (
                  <tr key={row.employee.id} className="align-top">
                    <td className="p-3 space-y-2 bg-slate-50/40 dark:bg-slate-900/30">
                      <div>
                        <p className="text-sm font-bold text-slate-900 dark:text-white">
                          {row.employee.firstName} {row.employee.lastName}
                        </p>
                        {row.employee.jobTitle && (
                          <p className="text-[11px] text-slate-500">
                            {row.employee.jobTitle}
                          </p>
                        )}
                      </div>

                      <div className="space-y-1">
                        <div className="flex justify-between text-[11px]">
                          <span className="text-slate-500">اشغال هفته</span>
                          <span className="font-semibold">
                            {formatHoursCompact(row.weeklyScheduledMinutes)} /{" "}
                            {formatHoursCompact(row.weeklyCapacityMinutes)} (
                            {toPersianDigits(row.utilizationPercent)}٪)
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                          <div
                            className={`h-full rounded-full ${
                              row.conflictDaysCount > 0 ||
                              row.utilizationPercent > 100
                                ? "bg-rose-500"
                                : row.utilizationPercent >= 80
                                  ? "bg-amber-500"
                                  : "bg-blue-600"
                            }`}
                            style={{
                              width: `${Math.min(100, row.utilizationPercent)}%`,
                            }}
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1">
                        <Badge className="text-[10px]">
                          برنامه باز: {toPersianDigits(row.openEventsCount)}
                        </Badge>
                        <Badge className="text-[10px]">
                          امروز: {toPersianDigits(row.todayEventsCount)}
                        </Badge>
                        <Badge className="text-[10px]">
                          آینده: {toPersianDigits(row.upcomingEventsCount)}
                        </Badge>
                        {row.conflictDaysCount > 0 && (
                          <Badge className="text-[10px] bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300">
                            {toPersianDigits(row.conflictDaysCount)} روز تداخل
                          </Badge>
                        )}
                      </div>
                    </td>

                    {row.days.map((day) => (
                      <td
                        key={day.jalaliKey}
                        className={`p-2 border-s border-slate-100 dark:border-slate-800 space-y-1.5 ${
                          day.hasConflict
                            ? "bg-rose-50/40 dark:bg-rose-950/15"
                            : !day.isWorkingDay
                              ? "bg-slate-100/50 dark:bg-slate-900/60"
                              : ""
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[10px] text-slate-500">
                            {day.isWorkingDay
                              ? `آزاد: ${formatHoursCompact(day.freeMinutes)}`
                              : "غیرکاری"}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              openAssignForCell(
                                row.employee.id,
                                day.jalaliKey,
                                day.freeSlots[0]
                              )
                            }
                            className="rounded p-0.5 text-slate-400 hover:bg-slate-200 hover:text-blue-600 dark:hover:bg-slate-800"
                            title="ثبت برنامه در این روز"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        {day.events.map((ev) => (
                          <Link
                            key={ev.id}
                            href={`/daily?date=${day.jalaliKey}&employeeId=${row.employee.id}`}
                            className={`block rounded-lg border p-1.5 text-[11px] transition-colors ${
                              ev.hasConflict
                                ? "border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200"
                                : "border-slate-200 bg-white hover:border-blue-300 dark:border-slate-700 dark:bg-slate-800/70"
                            }`}
                          >
                            {(ev.timeLabel || ev.hasConflict) && (
                              <div className="flex items-center justify-between gap-1 font-semibold">
                                {ev.timeLabel ? (
                                  <span>{toPersianDigits(ev.timeLabel)}</span>
                                ) : (
                                  <span />
                                )}
                                {ev.hasConflict && (
                                  <AlertTriangle className="h-3 w-3 text-rose-600 shrink-0" />
                                )}
                              </div>
                            )}
                            <p className="truncate mt-0.5">{ev.title}</p>
                          </Link>
                        ))}

                        {day.isWorkingDay && day.freeSlots.length > 0 && (
                          <p className="text-[10px] text-emerald-700 dark:text-emerald-400 leading-4">
                            آزاد:{" "}
                            {day.freeSlots
                              .map((s) => toPersianDigits(s.label))
                              .join("، ")}
                          </p>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>

          {/* Mobile & Tablet Cards */}
          <div className="xl:hidden space-y-3">
            {rows.map((row) => (
              <Card key={row.employee.id} className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-slate-900 dark:text-white">
                      {row.employee.firstName} {row.employee.lastName}
                    </h3>
                    <p className="text-xs text-slate-500">
                      اشغال هفته: {formatHoursCompact(row.weeklyScheduledMinutes)} از{" "}
                      {formatHoursCompact(row.weeklyCapacityMinutes)} (
                      {toPersianDigits(row.utilizationPercent)}٪)
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    <Badge className="text-[11px]">
                      برنامه باز: {toPersianDigits(row.openEventsCount)}
                    </Badge>
                    {row.conflictDaysCount > 0 && (
                      <Badge className="text-[11px] bg-rose-100 text-rose-700">
                        تداخل: {toPersianDigits(row.conflictDaysCount)} روز
                      </Badge>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {row.days.map((day) => (
                    <div
                      key={day.jalaliKey}
                      className="rounded-xl border border-slate-200 p-2.5 text-xs space-y-1 dark:border-slate-800"
                    >
                      <div className="flex items-center justify-between">
                        <Link
                          href={`/daily?date=${day.jalaliKey}&employeeId=${row.employee.id}`}
                          className="font-bold text-slate-800 dark:text-slate-100"
                        >
                          {day.weekdayLabel} ({day.jalaliDisplay})
                        </Link>
                        <button
                          type="button"
                          onClick={() =>
                            openAssignForCell(
                              row.employee.id,
                              day.jalaliKey,
                              day.freeSlots[0]
                            )
                          }
                          className="text-blue-600 text-[11px]"
                        >
                          + برنامه
                        </button>
                      </div>
                      {day.events.length === 0 ? (
                        <p className="text-[11px] text-slate-400">
                          {day.isWorkingDay
                            ? `کاملاً آزاد (${formatHoursCompact(day.freeMinutes)})`
                            : "روز غیرکاری"}
                        </p>
                      ) : (
                        day.events.map((ev) => (
                          <div
                            key={ev.id}
                            className={`rounded-lg px-2 py-1 text-[11px] ${
                              ev.hasConflict
                                ? "bg-rose-50 text-rose-800 dark:bg-rose-950/40 dark:text-rose-200"
                                : "bg-slate-50 dark:bg-slate-800"
                            }`}
                          >
                            {ev.timeLabel ? `${toPersianDigits(ev.timeLabel)} — ` : ""}
                            {ev.title}
                          </div>
                        ))
                      )}
                    </div>
                  ))}
                </div>
              </Card>
            ))}
          </div>
        </>
      )}

      <ScheduleEventModal
        open={modal.open}
        onClose={() => setModal({ open: false })}
        initial={modal.initial}
        defaultDateJalali={todayJalali}
        projects={projects}
        employees={employees}
        teams={teams}
      />
    </div>
  );
}
