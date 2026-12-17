"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  DndContext,
  PointerSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import type { Priority, ScheduleStatus } from "@prisma/client";
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Edit2,
  GripVertical,
  LayoutGrid,
  List,
  MapPin,
  Plus,
  Printer,
  Trash2,
} from "lucide-react";
import { PRIORITY_LABELS, SCHEDULE_STATUS_LABELS } from "@/lib/labels";
import { toPersianDigits } from "@/lib/persian";
import { useLiveFilters } from "@/lib/use-live-filters";
import {
  archiveScheduleEventAction,
  rescheduleEventHourAction,
  updateScheduleStatusAction,
  type ScheduleConflictDTO,
} from "@/modules/schedule/actions";
import { JalaliDatePicker } from "@/components/jalali/JalaliDatePicker";
import { Badge, Button, Card, Select } from "@/components/ui/primitives";
import { SearchableSelect } from "@/components/ui/SearchableSelect";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { ExportOptionsModal } from "@/components/shared/ExportOptionsModal";
import {
  ScheduleEventModal,
  type EditableScheduleEvent,
} from "@/components/shared/ScheduleEventModal";
import type {
  LookupOption,
  TaskStatusOption,
} from "@/components/shared/TaskFormModal";
import { DailyKanbanBoard } from "./DailyKanbanBoard";

export interface DailyEventItem {
  id: string;
  title: string;
  description: string | null;
  projectId: string | null;
  projectLabel: string | null;
  teamId: string | null;
  teamName: string | null;
  location: string | null;
  eventDateJalali: string;
  eventDateDisplay: string;
  hasTime: boolean;
  startTime: string;
  endTime: string;
  startHour: number | null;
  status: ScheduleStatus;
  priority: Priority;
  color: string | null;
  sortOrder: number;
  assigneeIds: string[];
  assigneeNames: string[];
  hasConflict: boolean;
}

interface DailyOperationsWorkspaceProps {
  initialView: "timeline" | "kanban";
  currentJalali: string;
  currentWeekdayLabel: string;
  prevJalali: string;
  nextJalali: string;
  todayJalali: string;
  timedEvents: DailyEventItem[];
  untimedEvents: DailyEventItem[];
  overdueEvents: DailyEventItem[];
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

const TIMELINE_HOURS = Array.from({ length: 15 }, (_, i) => i + 7); // 07:00 .. 21:00
const TIMELINE_EXPANDED_STORAGE_KEY = "taskor:daily-timeline-expanded";

function DailyEventCard({
  ev,
  onEdit,
  dragHandle,
}: {
  ev: DailyEventItem;
  onEdit: (ev: DailyEventItem) => void;
  dragHandle?: ReactNode;
}) {
  const st = SCHEDULE_STATUS_LABELS[ev.status];
  const pr = PRIORITY_LABELS[ev.priority];

  return (
    <div
      className={`rounded-xl border bg-white p-3 shadow-2xs dark:bg-slate-900 ${ev.hasConflict
        ? "border-rose-400 bg-rose-50/40 dark:border-rose-700 dark:bg-rose-950/20"
        : "border-slate-200 dark:border-slate-800"
        }`}
    >
      {ev.color && (
        <div
          className="mb-2 h-1 w-full rounded-full"
          style={{ backgroundColor: ev.color }}
        />
      )}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <Link
              href={`/schedule/${ev.id}`}
              className="font-bold text-sm text-slate-900 hover:text-blue-600 dark:text-white dark:hover:text-blue-400"
            >
              {ev.title}
            </Link>
            <Badge className={`text-[11px] ${st.className}`}>{st.label}</Badge>
            <Badge className={`text-[11px] ${pr.className}`}>{pr.label}</Badge>
            {ev.hasConflict && (
              <Badge className="text-[11px] bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300 gap-1">
                <AlertTriangle className="h-3 w-3" />
                <span>تداخل</span>
              </Badge>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
            {ev.hasTime && (
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                {`${toPersianDigits(ev.startTime)} تا ${toPersianDigits(ev.endTime)}`}
              </span>
            )}
            {ev.projectLabel && <span>{ev.projectLabel}</span>}
            {ev.location && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3 w-3" />
                {ev.location}
              </span>
            )}
          </div>

          {ev.assigneeNames.length > 0 && (
            <div className="flex flex-wrap gap-1 pt-1">
              {ev.assigneeNames.map((name) => (
                <span
                  key={name}
                  className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                >
                  {name}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="no-print flex items-center gap-1 shrink-0">
          {ev.status !== "COMPLETED" && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              title="علامت‌گذاری به‌عنوان انجام‌شده"
              onClick={() => updateScheduleStatusAction(ev.id, "COMPLETED")}
            >
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            title="ویرایش"
            onClick={() => onEdit(ev)}
          >
            <Edit2 className="h-3.5 w-3.5" />
          </Button>
          <ConfirmDialog
            triggerIcon={<Trash2 className="h-3.5 w-3.5 text-rose-500" />}
            triggerAriaLabel="حذف برنامه"
            triggerVariant="ghost"
            triggerSize="icon"
            triggerClassName="h-8 w-8"
            title="حذف برنامه"
            description={`آیا از حذف برنامه «${ev.title}» مطمئن هستید؟ (به سطل زباله منتقل می‌شود)`}
            confirmLabel="حذف شود"
            onConfirm={() => archiveScheduleEventAction(ev.id)}
          />
          {dragHandle}
        </div>
      </div>
    </div>
  );
}

function DraggableEventCard({
  ev,
  onEdit,
}: {
  ev: DailyEventItem;
  onEdit: (ev: DailyEventItem) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({ id: ev.id });

  const style = {
    transform: CSS.Translate.toString(transform),
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div ref={setNodeRef} style={style}>
      <DailyEventCard
        ev={ev}
        onEdit={onEdit}
        dragHandle={
          <button
            type="button"
            {...attributes}
            {...listeners}
            aria-label="جابه‌جایی ساعت برنامه"
            className="cursor-grab rounded p-1.5 text-slate-400 hover:bg-slate-100 active:cursor-grabbing dark:hover:bg-slate-800 touch-none"
          >
            <GripVertical className="h-4 w-4" />
          </button>
        }
      />
    </div>
  );
}

function HourSlot({
  hour,
  events,
  onEdit,
  onAddAtHour,
}: {
  hour: number;
  events: DailyEventItem[];
  onEdit: (ev: DailyEventItem) => void;
  onAddAtHour: (hour: number) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `hour:${hour}` });
  const hourStr = `${String(hour).padStart(2, "0")}:00`;

  return (
    <div
      ref={setNodeRef}
      className={`flex gap-3 border-b border-slate-100 py-2.5 px-2 transition-colors dark:border-slate-800/80 ${isOver ? "bg-blue-50/70 dark:bg-blue-950/30 rounded-xl" : ""
        }`}
    >
      <div className="w-16 shrink-0 flex flex-col items-start justify-between">
        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
          {toPersianDigits(hourStr)}
        </span>
        <button
          type="button"
          onClick={() => onAddAtHour(hour)}
          className="no-print text-[11px] text-blue-600 hover:underline dark:text-blue-400"
        >
          + ثبت
        </button>
      </div>

      <div className="flex-1 space-y-2 min-h-10">
        {events.map((ev) => (
          <DraggableEventCard key={ev.id} ev={ev} onEdit={onEdit} />
        ))}
      </div>
    </div>
  );
}

const DAILY_PRINT_OPTIONS = [
  { key: "time", label: "ساعت", defaultSelected: true },
  { key: "title", label: "عنوان برنامه", defaultSelected: true },
  { key: "projectLocation", label: "پروژه / محل", defaultSelected: true },
  { key: "team", label: "تیم", defaultSelected: false },
  { key: "assignees", label: "افراد اعزامی", defaultSelected: true },
  { key: "status", label: "وضعیت", defaultSelected: true },
  { key: "description", label: "توضیحات", defaultSelected: false },
];

export function DailyOperationsWorkspace({
  initialView,
  currentJalali,
  currentWeekdayLabel,
  prevJalali,
  nextJalali,
  todayJalali,
  timedEvents,
  untimedEvents,
  overdueEvents,
  projects,
  employees,
  teams,
  statuses,
  filters,
}: DailyOperationsWorkspaceProps) {
  const router = useRouter();
  const [viewMode, setViewMode] = useState<"timeline" | "kanban">(initialView);
  const [isTimelineExpanded, setIsTimelineExpanded] = useState(false);

  useEffect(() => {
    try {
      if (window.localStorage.getItem(TIMELINE_EXPANDED_STORAGE_KEY) === "1") {
        setIsTimelineExpanded(true);
      }
    } catch {
      // Ignore storage read failures
    }
  }, []);

  function toggleTimelineExpanded() {
    setIsTimelineExpanded((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(
          TIMELINE_EXPANDED_STORAGE_KEY,
          next ? "1" : "0"
        );
      } catch {
        // Ignore storage write failures
      }
      return next;
    });
  }
  const [modal, setModal] = useState<{
    open: boolean;
    initial?: Partial<EditableScheduleEvent>;
  }>({ open: false });

  const [dragConflict, setDragConflict] = useState<{
    eventId: string;
    hour: number;
    conflicts: ScheduleConflictDTO[];
  } | null>(null);
  const [dragError, setDragError] = useState<string | null>(null);

  const liveFilters = useLiveFilters({
    basePath: "/daily",
    initialFilters: filters,
    fixedParams: {
      date: currentJalali,
      view: viewMode === "kanban" ? "kanban" : undefined,
    },
  });

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 150, tolerance: 5 },
    })
  );

  function buildDayHref(
    jalaliDate: string,
    overrideView?: "timeline" | "kanban"
  ) {
    const params = new URLSearchParams();
    params.set("date", jalaliDate);
    const activeView = overrideView ?? viewMode;
    if (activeView === "kanban") params.set("view", "kanban");
    if (filters.employeeId) params.set("employeeId", filters.employeeId);
    if (filters.teamId) params.set("teamId", filters.teamId);
    if (filters.projectId) params.set("projectId", filters.projectId);
    return `/daily?${params.toString()}`;
  }

  function buildCalendarHref() {
    const params = new URLSearchParams();
    params.set("date", currentJalali);
    if (filters.employeeId) params.set("employeeId", filters.employeeId);
    if (filters.teamId) params.set("teamId", filters.teamId);
    if (filters.projectId) params.set("projectId", filters.projectId);
    return `/calendar?${params.toString()}`;
  }

  function openEdit(ev: DailyEventItem) {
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
    });
  }

  function openAddAtHour(hour: number) {
    const startTime = `${String(hour).padStart(2, "0")}:00`;
    const endTime = `${String(Math.min(23, hour + 1)).padStart(2, "0")}:00`;
    setModal({
      open: true,
      initial: {
        eventDateJalali: currentJalali,
        hasTime: true,
        startTime,
        endTime,
      },
    });
  }

  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over) return;
    const overId = String(over.id);
    if (!overId.startsWith("hour:")) return;

    const hour = Number(overId.slice(5));
    const eventId = String(active.id);
    setDragError(null);
    setDragConflict(null);

    const res = await rescheduleEventHourAction({ eventId, hour });
    if (!res.ok) {
      if (res.requiresOverride && res.conflicts) {
        setDragConflict({ eventId, hour, conflicts: res.conflicts });
      } else {
        setDragError(res.error);
      }
    }
  }

  async function confirmDragOverride() {
    if (!dragConflict) return;
    const res = await rescheduleEventHourAction({
      eventId: dragConflict.eventId,
      hour: dragConflict.hour,
      confirmOverride: true,
    });
    if (!res.ok) {
      setDragError(res.error);
    }
    setDragConflict(null);
  }

  const allEventsToday = [...timedEvents, ...untimedEvents];
  const hasAnyConflictToday = allEventsToday.some((e) => e.hasConflict);
  const [printOpen, setPrintOpen] = useState(false);
  const [printCols, setPrintCols] = useState<string[]>([
    "time",
    "title",
    "projectLocation",
    "assignees",
    "status",
  ]);

  // Events before 07:00 or after 21:00 get placed cleanly in the closest edge slot (07 or 21)
  function eventsForHour(hour: number) {
    return timedEvents.filter((ev) => {
      if (ev.startHour === null) return false;
      if (hour === 7 && ev.startHour <= 7) return true;
      if (hour === 21 && ev.startHour >= 21) return true;
      return ev.startHour === hour;
    });
  }

  return (
    <div className="space-y-5">
      {/* Header & Day Switcher */}
      <div className="no-print flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            برنامه عملیات روزانه
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {currentWeekdayLabel}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
            <Link
              href={buildDayHref(prevJalali)}
              className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ChevronRight className="h-4 w-4" />
              <span>روز قبل</span>
            </Link>
            <Link
              href={buildDayHref(todayJalali)}
              className="inline-flex h-8 items-center rounded-lg px-3 text-xs font-semibold text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-500/10"
            >
              امروز
            </Link>
            <Link
              href={buildDayHref(nextJalali)}
              className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <span>روز بعد</span>
              <ChevronLeft className="h-4 w-4" />
            </Link>
          </div>

          <div className="w-40">
            <JalaliDatePicker
              value={currentJalali}
              onChange={(val) => {
                if (val) router.push(buildDayHref(val));
              }}
            />
          </div>

          <div className="flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setViewMode("timeline")}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium cursor-pointer ${viewMode === "timeline"
                ? "bg-blue-600 text-white"
                : "text-slate-600 dark:text-slate-300"
                }`}
            >
              <List className="h-3.5 w-3.5" />
              <span>تایم‌لاین</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("kanban")}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium cursor-pointer ${viewMode === "kanban"
                ? "bg-blue-600 text-white"
                : "text-slate-600 dark:text-slate-300"
                }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>برد کانبان</span>
            </button>
          </div>

          <Link
            href={buildCalendarHref()}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-900 transition-all duration-100 hover:bg-slate-50 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
          >
            <CalendarDays className="h-4 w-4" />
            <span>تقویم</span>
          </Link>

          <Button
            type="button"
            variant="outline"
            onClick={() => setPrintOpen(true)}
          >
            <Printer className="h-4 w-4" />
            <span>چاپ برنامه</span>
          </Button>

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
      <Card className="no-print p-3">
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
      </Card>

      {/* Conflict Alert Banners */}
      {hasAnyConflictToday && (
        <div className="no-print rounded-2xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-800 flex items-center gap-2 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-200">
          <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
          <span>
            در برنامه امروز تداخل زمانی بین برنامه‌های یک یا چند نیرو وجود دارد (با برچسب «تداخل» مشخص شده‌اند).
          </span>
        </div>
      )}

      {dragConflict && (
        <div className="no-print rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900 space-y-2 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200">
          <p className="font-bold">
            تداخل زمانی هنگام جابه‌جایی به ساعت {toPersianDigits(`${String(dragConflict.hour).padStart(2, "0")}:00`)}:
          </p>
          <ul className="list-disc ps-4">
            {dragConflict.conflicts.map((c, idx) => (
              <li key={idx}>
                {c.employeeName} در «{c.conflictingTitle}» ({c.timeRange})
              </li>
            ))}
          </ul>
          <div className="flex gap-2">
            <Button type="button" size="sm" onClick={confirmDragOverride}>
              تایید جابه‌جایی با وجود تداخل
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setDragConflict(null)}
            >
              انصراف
            </Button>
          </div>
        </div>
      )}

      {dragError && (
        <div className="no-print rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {dragError}
        </div>
      )}

      {/* Printable Daily Sheet (visible on print) */}
      <div className="hidden print:block space-y-4">
        <div className="border-b pb-2">
          <h1 className="text-lg font-bold">برنامه عملیات روزانه — {currentWeekdayLabel}</h1>
        </div>
        <table className="w-full text-xs border-collapse border border-slate-300">
          <thead>
            <tr className="bg-slate-100">
              {printCols.map((colKey) => {
                const label =
                  DAILY_PRINT_OPTIONS.find((o) => o.key === colKey)?.label ??
                  colKey;
                return (
                  <th key={colKey} className="border border-slate-300 p-2 text-right">
                    {label}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {allEventsToday.map((ev) => (
              <tr key={ev.id}>
                {printCols.map((colKey) => {
                  let cell = "—";
                  if (colKey === "time") {
                    cell = ev.hasTime
                      ? `${toPersianDigits(ev.startTime)} - ${toPersianDigits(ev.endTime)}`
                      : "—";
                  } else if (colKey === "title") {
                    cell = ev.title;
                  } else if (colKey === "projectLocation") {
                    cell =
                      [ev.projectLabel, ev.location].filter(Boolean).join(" • ") ||
                      "—";
                  } else if (colKey === "team") {
                    cell = ev.teamName ?? "—";
                  } else if (colKey === "assignees") {
                    cell = ev.assigneeNames.join("، ") || "—";
                  } else if (colKey === "status") {
                    cell = SCHEDULE_STATUS_LABELS[ev.status].label;
                  } else if (colKey === "description") {
                    cell = ev.description ?? "—";
                  }
                  return (
                    <td
                      key={colKey}
                      className={`border border-slate-300 p-2 ${
                        colKey === "title" ? "font-medium" : ""
                      }`}
                    >
                      {cell}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Interactive Screen Layout */}
      <div className="no-print space-y-4">
        {viewMode === "kanban" ? (
          <DailyKanbanBoard
            todayEvents={allEventsToday}
            overdueEvents={overdueEvents}
            onEdit={openEdit}
          />
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 items-start">
            {/* Timeline (2 cols) */}
            <div className="xl:col-span-2 space-y-4">
              <Card className="p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div className="space-y-0.5">
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      برنامه‌های زمان‌بندی‌شده ({toPersianDigits(timedEvents.length)})
                    </h2>
                    {isTimelineExpanded && (
                      <p className="text-xs text-slate-400">
                        برای تغییر ساعت، کارت را روی ردیف ساعت بکشید
                      </p>
                    )}
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    aria-expanded={isTimelineExpanded}
                    onClick={toggleTimelineExpanded}
                  >
                    {isTimelineExpanded ? (
                      <>
                        <ChevronUp className="h-4 w-4" />
                        <span>بستن تایم‌لاین ساعتی</span>
                      </>
                    ) : (
                      <>
                        <ChevronDown className="h-4 w-4" />
                        <span>باز کردن تایم‌لاین ساعتی (۰۷ تا ۲۱)</span>
                      </>
                    )}
                  </Button>
                </div>

                {(() => {
                  const untimedSection = (
                    <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                          برنامه‌های بدون ساعت مشخص ({toPersianDigits(untimedEvents.length)})
                        </h3>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            setModal({
                              open: true,
                              initial: { eventDateJalali: currentJalali, hasTime: false },
                            })
                          }
                        >
                          + ثبت بدون ساعت
                        </Button>
                      </div>

                      {untimedEvents.length === 0 ? (
                        <p className="text-xs text-slate-400 py-2">
                          برنامه‌ای بدون ساعت مشخص برای این روز ثبت نشده است.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {untimedEvents.map((ev) =>
                            isTimelineExpanded ? (
                              <DraggableEventCard key={ev.id} ev={ev} onEdit={openEdit} />
                            ) : (
                              <DailyEventCard key={ev.id} ev={ev} onEdit={openEdit} />
                            )
                          )}
                        </div>
                      )}
                    </div>
                  );

                  if (isTimelineExpanded) {
                    return (
                      <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
                        <div>
                          {TIMELINE_HOURS.map((hour) => (
                            <HourSlot
                              key={hour}
                              hour={hour}
                              events={eventsForHour(hour)}
                              onEdit={openEdit}
                              onAddAtHour={openAddAtHour}
                            />
                          ))}
                        </div>
                        {untimedSection}
                      </DndContext>
                    );
                  }

                  return (
                    <>
                      {timedEvents.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-slate-200 py-6 text-center space-y-2 dark:border-slate-800">
                          <p className="text-xs text-slate-400">
                            برنامه ساعت‌داری برای این روز ثبت نشده است.
                          </p>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              setModal({
                                open: true,
                                initial: { eventDateJalali: currentJalali, hasTime: true },
                              })
                            }
                          >
                            <Plus className="h-3.5 w-3.5" />
                            <span>ثبت برنامه ساعت‌دار</span>
                          </Button>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {timedEvents.map((ev) => (
                            <DailyEventCard key={ev.id} ev={ev} onEdit={openEdit} />
                          ))}
                        </div>
                      )}
                      {untimedSection}
                    </>
                  );
                })()}
              </Card>
            </div>

            {/* Right Operational Panel: Overdue */}
            <div className="space-y-4">
              <Card className="p-4 space-y-3">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  برنامه‌های عقب‌افتاده ({toPersianDigits(overdueEvents.length)})
                </h2>
                {overdueEvents.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    برنامه عقب‌افتاده‌ای وجود ندارد.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                    {overdueEvents.map((ev) => (
                      <li key={ev.id} className="py-2.5 space-y-1 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <Link
                            href={`/schedule/${ev.id}`}
                            className="font-semibold text-slate-800 hover:text-blue-600 dark:text-slate-200 dark:hover:text-blue-400"
                          >
                            {ev.title}
                          </Link>
                          <Badge className="bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
                            {ev.eventDateDisplay}
                          </Badge>
                        </div>
                        <div className="flex items-center justify-between text-slate-500">
                          <span>{ev.assigneeNames.join("، ") || "بدون نیرو"}</span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openEdit(ev)}
                              className="text-blue-600 hover:underline"
                            >
                              ویرایش
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateScheduleStatusAction(ev.id, "COMPLETED")
                              }
                              className="text-emerald-600 hover:underline"
                            >
                              تکمیل
                            </button>
                            <ConfirmDialog
                              triggerLabel="حذف"
                              triggerVariant="ghost"
                              triggerClassName="h-6 px-1.5 text-[11px] text-rose-600"
                              title="حذف برنامه"
                              description={`آیا از حذف برنامه «${ev.title}» مطمئن هستید؟`}
                              confirmLabel="حذف شود"
                              onConfirm={() => archiveScheduleEventAction(ev.id)}
                            />
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>
          </div>
        )}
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

      <ExportOptionsModal
        open={printOpen}
        title="انتخاب ستون‌ها برای چاپ برنامه روزانه"
        confirmLabel="چاپ برنامه"
        storageKey="print-opts:daily-schedule"
        options={DAILY_PRINT_OPTIONS}
        onClose={() => setPrintOpen(false)}
        onConfirm={(selected) => {
          setPrintCols(selected);
          setPrintOpen(false);
          requestAnimationFrame(() =>
            requestAnimationFrame(() => window.print())
          );
        }}
      />
    </div>
  );
}
