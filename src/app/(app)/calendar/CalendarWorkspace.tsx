"use client";

import Link from "next/link";
import { useState } from "react";
import type { ScheduleStatus } from "@prisma/client";
import { ChevronLeft, ChevronRight, Plus, Trash2 } from "lucide-react";
import { SCHEDULE_STATUS_LABELS } from "@/lib/labels";
import { toPersianDigits } from "@/lib/persian";
import { archiveScheduleEventAction } from "@/modules/schedule/actions";
import { Badge, Button, Card, Select } from "@/components/ui/primitives";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import {
  ScheduleEventModal,
  type EditableScheduleEvent,
} from "@/components/shared/ScheduleEventModal";
import type { LookupOption } from "@/components/shared/TaskFormModal";

export interface CalendarDayCell {
  jalaliKey: string;
  jalaliDisplay: string;
  weekdayShort: string;
  events: {
    id: string;
    title: string;
    description: string | null;
    projectId: string | null;
    taskId: string | null;
    teamId: string | null;
    location: string | null;
    eventDateJalali: string;
    hasTime: boolean;
    startTime: string;
    endTime: string;
    timeLabel: string;
    status: ScheduleStatus;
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
  filters: {
    employeeId: string;
    teamId: string;
    projectId: string;
  };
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
  filters,
}: CalendarWorkspaceProps) {
  const [modal, setModal] = useState<{
    open: boolean;
    initial?: Partial<EditableScheduleEvent>;
  }>({ open: false });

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
                initial: { eventDateJalali: currentJalali, hasTime: true },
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
        <form
          method="GET"
          action="/calendar"
          className="grid grid-cols-1 sm:grid-cols-4 gap-2"
        >
          <input type="hidden" name="view" value={view} />
          <input type="hidden" name="date" value={currentJalali} />
          <Select name="employeeId" defaultValue={filters.employeeId}>
            <option value="">همه نیروها</option>
            {employees.map((e) => (
              <option key={e.id} value={e.id}>
                {e.label}
              </option>
            ))}
          </Select>
          <Select name="teamId" defaultValue={filters.teamId}>
            <option value="">همه تیم‌ها</option>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </Select>
          <Select name="projectId" defaultValue={filters.projectId}>
            <option value="">همه پروژه‌ها</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </Select>
          <Button type="submit" variant="secondary">
            فیلتر
          </Button>
        </form>
      </Card>

      {/* Calendar Grid */}
      <div
        className={`grid gap-3 ${
          view === "day"
            ? "grid-cols-1"
            : view === "week"
              ? "grid-cols-1 md:grid-cols-2 xl:grid-cols-7"
              : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7"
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
                      initial: { eventDateJalali: day.jalaliKey, hasTime: true },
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
                    return (
                      <div
                        key={ev.id}
                        className="group rounded-lg border border-slate-200/80 bg-slate-50/80 p-2 text-xs hover:border-blue-300 dark:border-slate-800 dark:bg-slate-800/50"
                      >
                        <div className="flex items-start justify-between gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              setModal({
                                open: true,
                                initial: {
                                  id: ev.id,
                                  title: ev.title,
                                  description: ev.description,
                                  projectId: ev.projectId,
                                  taskId: ev.taskId,
                                  teamId: ev.teamId,
                                  location: ev.location,
                                  eventDateJalali: ev.eventDateJalali,
                                  hasTime: ev.hasTime,
                                  startTime: ev.startTime,
                                  endTime: ev.endTime,
                                  status: ev.status,
                                  assigneeIds: ev.assigneeIds,
                                },
                              })
                            }
                            className="flex-1 text-right font-semibold text-slate-800 hover:text-blue-600 dark:text-slate-100 dark:hover:text-blue-400 truncate cursor-pointer"
                          >
                            {ev.title}
                          </button>
                          <div className="flex items-center gap-0.5 shrink-0">
                            <Badge className={`text-[10px] ${st.className}`}>
                              {toPersianDigits(ev.timeLabel)}
                            </Badge>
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
                        {ev.assignees.length > 0 && (
                          <p className="mt-1 text-[11px] text-slate-500 truncate">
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
      />
    </div>
  );
}
