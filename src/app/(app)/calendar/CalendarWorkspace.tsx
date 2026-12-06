"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Priority, ScheduleStatus } from "@prisma/client";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Edit2,
  MapPin,
  Plus,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { PRIORITY_LABELS, SCHEDULE_STATUS_LABELS } from "@/lib/labels";
import { toPersianDigits } from "@/lib/persian";
import { useLiveFilters } from "@/lib/use-live-filters";
import {
  archiveScheduleEventAction,
  updateScheduleStatusAction,
} from "@/modules/schedule/actions";
import { Badge, Button, Card, Select } from "@/components/ui/primitives";
import { SearchableSelect } from "@/components/ui/SearchableSelect";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import {
  ScheduleEventModal,
  type EditableScheduleEvent,
} from "@/components/shared/ScheduleEventModal";
import type {
  LookupOption,
  TaskStatusOption,
} from "@/components/shared/TaskFormModal";

export interface CalendarDayCell {
  jalaliKey: string;
  jalaliDisplay: string;
  weekdayShort: string;
  events: {
    id: string;
    title: string;
    description: string | null;
    projectId: string | null;
    teamId: string | null;
    location: string | null;
    eventDateJalali: string;
    hasTime: boolean;
    startTime: string;
    endTime: string;
    timeLabel: string | null;
    status: ScheduleStatus;
    priority: Priority;
    color: string | null;
    projectLabel: string | null;
    assigneeIds: string[];
    assignees: string[];
  }[];
}

interface CalendarWorkspaceProps {
  view: "day" | "week" | "month";
  currentJalali: string;
  todayJalali: string;
  prevAnchor: string;
  nextAnchor: string;
  days: CalendarDayCell[];
  projects: LookupOption[];
  employees: LookupOption[];
  teams: LookupOption[];
  statuses: TaskStatusOption[];
  filters: {
    employeeId: string;
    teamId: string;
    projectId: string;
  };
}

const GRID_COLS_BY_COUNT: Record<number, string> = {
  7: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7",
  6: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6",
  5: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5",
  4: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4",
  3: "grid-cols-1 md:grid-cols-2 xl:grid-cols-3",
  2: "grid-cols-1 md:grid-cols-2",
  1: "grid-cols-1",
};

function getScaleStorageKey(view: "week" | "month"): string {
  return `taskor:calendar-card-scale:${view}`;
}

function clampScale(val: number): number {
  if (!Number.isFinite(val)) return 1;
  return Math.max(1, Math.min(7, Math.round(val)));
}

export function CalendarWorkspace({
  view,
  currentJalali,
  todayJalali,
  prevAnchor,
  nextAnchor,
  days,
  projects,
  employees,
  teams,
  statuses,
  filters,
}: CalendarWorkspaceProps) {
  const [modal, setModal] = useState<{
    open: boolean;
    initial?: Partial<EditableScheduleEvent>;
  }>({ open: false });
  const [cardScale, setCardScale] = useState(1);

  const liveFilters = useLiveFilters({
    basePath: "/calendar",
    initialFilters: filters,
    fixedParams: { view, date: currentJalali },
  });

  useEffect(() => {
    if (view !== "week" && view !== "month") return;
    try {
      const saved = window.localStorage.getItem(getScaleStorageKey(view));
      setCardScale(saved ? clampScale(Number(saved)) : 1);
    } catch {
      setCardScale(1);
    }
  }, [view]);

  function handleScaleChange(nextVal: number) {
    const clamped = clampScale(nextVal);
    setCardScale(clamped);
    if (view === "week" || view === "month") {
      try {
        window.localStorage.setItem(getScaleStorageKey(view), String(clamped));
      } catch {
        // Ignore storage write errors
      }
    }
  }

  const columns = view === "day" ? 1 : 8 - cardScale;
  const showExpandedDetails = columns <= 4;
  const showDescription = columns <= 2;

  function buildHref(nextView: "day" | "week" | "month", dateStr: string) {
    const params = new URLSearchParams();
    params.set("view", nextView);
    params.set("date", dateStr);
    if (filters.employeeId) params.set("employeeId", filters.employeeId);
    if (filters.teamId) params.set("teamId", filters.teamId);
    if (filters.projectId) params.set("projectId", filters.projectId);
    return `/calendar?${params.toString()}`;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            تقویم عملیاتی شمسی
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            مرور برنامه‌های روزانه، هفتگی و ماهانه با لینک مستقیم به برنامه امروز
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl border border-slate-200 bg-white p-1 text-xs dark:border-slate-800 dark:bg-slate-900">
            {(
              [
                ["day", "روزانه"],
                ["week", "هفتگی"],
                ["month", "ماهانه"],
              ] as const
            ).map(([key, label]) => (
              <Link
                key={key}
                href={buildHref(key, currentJalali)}
                className={`rounded-lg px-3 py-1.5 font-medium ${
                  view === key
                    ? "bg-blue-600 text-white"
                    : "text-slate-600 dark:text-slate-300"
                }`}
              >
                {label}
              </Link>
            ))}
          </div>

          <div className="flex items-center rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
            <Link
              href={buildHref(view, prevAnchor)}
              className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ChevronRight className="h-4 w-4" />
              <span>قبلی</span>
            </Link>
            <Link
              href={buildHref(view, todayJalali)}
              className="inline-flex h-8 items-center rounded-lg px-3 text-xs font-semibold text-blue-600 hover:bg-blue-50 dark:text-blue-400"
            >
              امروز
            </Link>
            <Link
              href={buildHref(view, nextAnchor)}
              className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <span>بعدی</span>
              <ChevronLeft className="h-4 w-4" />
            </Link>
          </div>

          <Button
            type="button"
            onClick={() =>
              setModal({
                open: true,
                initial: { eventDateJalali: currentJalali, hasTime: false },
              })
            }
          >
            <Plus className="h-4 w-4" />
            <span>ثبت برنامه</span>
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card className="p-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <Select
            name="employeeId"
            value={liveFilters.values.employeeId}
            onChange={(e) =>
              liveFilters.setImmediate("employeeId", e.target.value)
            }
          >
            <option value="">همه نیروها</option>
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
          <SearchableSelect
            name="projectId"
            options={projects}
            value={liveFilters.values.projectId}
            emptyLabel="همه پروژه‌ها"
            placeholder="جست‌وجوی پروژه..."
            onChange={(val) => liveFilters.setImmediate("projectId", val)}
          />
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

        {(view === "week" || view === "month") && (
          <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
              <SlidersHorizontal className="h-3.5 w-3.5 text-slate-400" />
              <span className="font-medium">اندازه کارت‌های تاریخ:</span>
              <Badge className="text-[11px]">
                {toPersianDigits(columns)} ستونه
              </Badge>
            </div>
            <div className="flex items-center gap-2.5 w-full sm:w-64">
              <span className="text-[11px] text-slate-400 shrink-0">کوچک</span>
              <input
                type="range"
                min={1}
                max={7}
                step={1}
                value={cardScale}
                onChange={(e) => handleScaleChange(Number(e.target.value))}
                aria-label="اندازه کارت‌های تاریخ"
                className="w-full accent-blue-600 cursor-pointer"
              />
              <span className="text-[11px] text-slate-400 shrink-0">بزرگ</span>
            </div>
          </div>
        )}
      </Card>

      {/* Calendar Grid */}
      <div
        className={`grid gap-3 ${
          GRID_COLS_BY_COUNT[columns] ?? GRID_COLS_BY_COUNT[7]
        }`}
      >
        {days.map((day) => {
          const isToday = day.jalaliKey === todayJalali;
          return (
            <Card
              key={day.jalaliKey}
              className={`p-3 flex flex-col gap-2 min-h-36 ${
                isToday ? "border-blue-500 ring-1 ring-blue-500/30" : ""
              }`}
            >
              <div className="flex items-center justify-between gap-1 border-b border-slate-100 pb-2 dark:border-slate-800">
                <Link
                  href={`/daily?date=${day.jalaliKey}`}
                  className="text-xs font-bold text-slate-900 hover:text-blue-600 dark:text-white dark:hover:text-blue-400"
                >
                  {day.weekdayShort} {day.jalaliDisplay}
                </Link>
                <button
                  type="button"
                  onClick={() =>
                    setModal({
                      open: true,
                      initial: { eventDateJalali: day.jalaliKey, hasTime: false },
                    })
                  }
                  className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-blue-600 dark:hover:bg-slate-800"
                  title="ثبت برنامه در این روز"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>

              {day.events.length === 0 ? (
                <p className="text-[11px] text-slate-400 py-2">بدون برنامه</p>
              ) : (
                <div className="space-y-1.5">
                  {day.events.map((ev) => {
                    const st = SCHEDULE_STATUS_LABELS[ev.status];
                    const pr = PRIORITY_LABELS[ev.priority];
                    return (
                      <div
                        key={ev.id}
                        className={`group rounded-lg border border-slate-200/80 bg-slate-50/80 text-xs hover:border-blue-300 dark:border-slate-800 dark:bg-slate-800/50 ${
                          showExpandedDetails ? "p-2.5 space-y-1.5" : "p-2"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-1.5">
                          <Link
                            href={`/schedule/${ev.id}`}
                            className={`flex flex-1 items-start gap-1.5 text-right font-semibold text-slate-800 hover:text-blue-600 dark:text-slate-100 dark:hover:text-blue-400 ${
                              showExpandedDetails ? "min-w-0" : "truncate"
                            }`}
                          >
                            {ev.color && (
                              <span
                                className="mt-1 h-2 w-2 rounded-full shrink-0"
                                style={{ backgroundColor: ev.color }}
                              />
                            )}
                            <span
                              className={
                                showExpandedDetails
                                  ? "whitespace-normal wrap-break-word leading-5"
                                  : "truncate"
                              }
                            >
                              {ev.title}
                            </span>
                          </Link>
                          <div className="flex items-center gap-0.5 shrink-0">
                            {ev.timeLabel && (
                              <Badge className={`text-[10px] ${st.className}`}>
                                {toPersianDigits(ev.timeLabel)}
                              </Badge>
                            )}
                            {ev.status !== "COMPLETED" && (
                              <button
                                type="button"
                                aria-label="علامت‌گذاری به‌عنوان انجام‌شده"
                                title="علامت‌گذاری به‌عنوان انجام‌شده"
                                onClick={() =>
                                  updateScheduleStatusAction(ev.id, "COMPLETED")
                                }
                                className="inline-flex h-6 w-6 items-center justify-center rounded text-emerald-600 hover:bg-emerald-50 opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto focus-visible:opacity-100 focus-visible:pointer-events-auto transition-opacity cursor-pointer dark:text-emerald-400 dark:hover:bg-emerald-950/40"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              aria-label="ویرایش برنامه"
                              onClick={() =>
                                setModal({
                                  open: true,
                                  initial: {
                                    id: ev.id,
                                    title: ev.title,
                                    description: ev.description,
                                    projectId: ev.projectId,
                                    teamId: ev.teamId,
                                    location: ev.location,
                                    eventDateJalali: ev.eventDateJalali,
                                    hasTime: ev.hasTime,
                                    startTime: ev.startTime,
                                    endTime: ev.endTime,
                                    status: ev.status,
                                    priority: ev.priority,
                                    color: ev.color,
                                    assigneeIds: ev.assigneeIds,
                                  },
                                })
                              }
                              className="inline-flex h-6 w-6 items-center justify-center rounded text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 opacity-80 sm:opacity-0 sm:group-hover:opacity-100 dark:hover:bg-slate-700"
                            >
                              <Edit2 className="h-3 w-3" />
                            </button>
                            <ConfirmDialog
                              triggerIcon={<Trash2 className="h-3 w-3 text-rose-500" />}
                              triggerAriaLabel="حذف برنامه"
                              triggerVariant="ghost"
                              triggerSize="icon"
                              triggerClassName="h-6 w-6 opacity-80 sm:opacity-0 sm:group-hover:opacity-100"
                              title="حذف برنامه"
                              description={`آیا از حذف برنامه «${ev.title}» مطمئن هستید؟`}
                              confirmLabel="حذف شود"
                              onConfirm={() => archiveScheduleEventAction(ev.id)}
                            />
                          </div>
                        </div>
                        {showExpandedDetails && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge className={`text-[10px] ${st.className}`}>
                              {st.label}
                            </Badge>
                            <Badge className={`text-[10px] ${pr.className}`}>
                              {pr.label}
                            </Badge>
                            {ev.projectLabel && (
                              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                {ev.projectLabel}
                              </span>
                            )}
                          </div>
                        )}
                        {showExpandedDetails && ev.location && (
                          <p className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                            <MapPin className="h-3 w-3 shrink-0" />
                            <span>{ev.location}</span>
                          </p>
                        )}
                        {showDescription && ev.description && (
                          <p className="text-[11px] leading-5 text-slate-600 dark:text-slate-300 line-clamp-3 whitespace-pre-line">
                            {ev.description}
                          </p>
                        )}
                        {ev.assignees.length > 0 && (
                          <p
                            className={`mt-1 text-[11px] text-slate-500 ${
                              showExpandedDetails ? "leading-4" : "truncate"
                            }`}
                          >
                            {ev.assignees.join("، ")}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          );
        })}
      </div>

      <ScheduleEventModal
        open={modal.open}
        onClose={() => setModal({ open: false })}
        initial={modal.initial}
        defaultDateJalali={currentJalali}
        projects={projects}
        employees={employees}
        teams={teams}
        statuses={statuses}
      />
    </div>
  );
}
