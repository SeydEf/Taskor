"use client";

import { useActionState, useEffect, useState, type ReactNode } from "react";
import { AlertTriangle, ArrowLeftRight, Trash2, X } from "lucide-react";
import type { Priority, ScheduleStatus } from "@prisma/client";
import {
  PRIORITY_LABELS,
  SCHEDULE_STATUS_LABELS,
  TASK_COLOR_PRESETS,
} from "@/lib/labels";
import { toPersianDigits } from "@/lib/persian";
import {
  archiveScheduleEventAction,
  saveScheduleEventAction,
  type ScheduleActionState,
} from "@/modules/schedule/actions";
import { JalaliDatePicker } from "@/components/jalali/JalaliDatePicker";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { ConvertEntityModal } from "@/components/shared/ConvertEntityModal";
import { Button, Input, Select, Textarea } from "@/components/ui/primitives";
import { SearchableSelect } from "@/components/ui/SearchableSelect";
import type { LookupOption, TaskStatusOption } from "./TaskFormModal";

export interface EditableScheduleEvent {
  id?: string;
  title: string;
  description: string | null;
  projectId: string | null;
  teamId: string | null;
  location: string | null;
  eventDateJalali: string;
  hasTime: boolean;
  startTime: string;
  endTime: string;
  status: ScheduleStatus;
  priority?: Priority;
  color?: string | null;
  assigneeIds: string[];
}

interface ScheduleEventFormBodyProps {
  projects: LookupOption[];
  employees: LookupOption[];
  teams: LookupOption[];
  statuses?: TaskStatusOption[];
  initial?: Partial<EditableScheduleEvent>;
  readOnly?: boolean;
  defaultDateJalali: string;
  redirectAfterConvert?: boolean;
  onSuccess?: () => void;
  onCancel?: () => void;
}

const INITIAL_STATE: ScheduleActionState = {};

interface CapacityPreviewItem {
  employeeId: string;
  employeeName: string;
  isWorkingDay: boolean;
  scheduledMinutes: number;
  freeMinutes: number;
  freeSlots: string[];
  conflicts: { title: string; timeRange: string }[];
}

function formatMinutesLabel(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (m === 0) return `${toPersianDigits(h)} ساعت`;
  return `${toPersianDigits(h)} ساعت و ${toPersianDigits(m)} دقیقه`;
}

export function ScheduleEventFormBody({
  projects,
  employees,
  teams,
  statuses = [],
  initial,
  readOnly = false,
  defaultDateJalali,
  redirectAfterConvert = false,
  onSuccess,
  onCancel,
}: ScheduleEventFormBodyProps) {
  const [state, formAction, pending] = useActionState(
    saveScheduleEventAction,
    INITIAL_STATE
  );
  const [selectedAssignees, setSelectedAssignees] = useState<string[]>(
    initial?.assigneeIds ?? []
  );
  const [eventDate, setEventDate] = useState<string>(
    initial?.eventDateJalali || defaultDateJalali
  );
  const [hasTime, setHasTime] = useState<boolean>(initial?.hasTime ?? false);
  const [startTime, setStartTime] = useState<string>(
    initial?.startTime || "09:00"
  );
  const [endTime, setEndTime] = useState<string>(initial?.endTime || "11:00");
  const [selectedPriority, setSelectedPriority] = useState<Priority>(
    initial?.priority ?? "MEDIUM"
  );
  const [selectedColor, setSelectedColor] = useState<string>(
    initial?.color ?? ""
  );
  const [confirmOverride, setConfirmOverride] = useState(false);
  const [convertOpen, setConvertOpen] = useState(false);
  const [capacityPreview, setCapacityPreview] = useState<
    CapacityPreviewItem[]
  >([]);

  useEffect(() => {
    if (readOnly || !eventDate || selectedAssignees.length === 0) {
      setCapacityPreview([]);
      return;
    }

    const controller = new AbortController();
    const params = new URLSearchParams({
      date: eventDate,
      employeeIds: selectedAssignees.join(","),
    });
    if (hasTime && startTime && endTime) {
      params.set("startTime", startTime);
      params.set("endTime", endTime);
    }
    if (initial?.id) {
      params.set("excludeEventId", initial.id);
    }

    const timer = setTimeout(() => {
      fetch(`/api/capacity/check?${params.toString()}`, {
        signal: controller.signal,
      })
        .then((r) => (r.ok ? r.json() : { items: [] }))
        .then((json: { items?: CapacityPreviewItem[] }) => {
          setCapacityPreview(json.items ?? []);
        })
        .catch(() => {});
    }, 180);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [eventDate, hasTime, startTime, endTime, selectedAssignees, initial?.id, readOnly]);

  useEffect(() => {
    if (state.success) {
      onSuccess?.();
    }
  }, [state, onSuccess]);

  function toggleAssignee(id: string) {
    setSelectedAssignees((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
    setConfirmOverride(false);
  }

  return (
    <>
    <form action={formAction} className="space-y-3">
      <fieldset disabled={readOnly} className="space-y-3 disabled:opacity-90">
      {initial?.id && <input type="hidden" name="id" value={initial.id} />}
      <input type="hidden" name="hasTime" value={String(hasTime)} />
      <input type="hidden" name="color" value={selectedColor} />
      <input
        type="hidden"
        name="confirmConflictOverride"
        value={String(confirmOverride)}
      />
      {selectedAssignees.map((id) => (
        <input key={id} type="hidden" name="assigneeIds" value={id} />
      ))}

      <div className="space-y-1">
        <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
          عنوان برنامه اجرایی *
        </label>
        <Input
          name="title"
          required
          autoFocus
          defaultValue={initial?.title ?? ""}
          placeholder="مثلاً اعزام تیم برای نصب دوربین ورودی"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            تاریخ اجرا *
          </label>
          <JalaliDatePicker
            name="eventDate"
            required
            disabled={readOnly}
            value={eventDate}
            onChange={(v) => {
              setEventDate(v);
              setConfirmOverride(false);
            }}
          />
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            وضعیت برنامه
          </label>
          <Select name="status" defaultValue={initial?.status ?? "PLANNED"}>
            {Object.entries(SCHEDULE_STATUS_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <div className="space-y-2 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
        <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={hasTime}
            onChange={(e) => {
              setHasTime(e.target.checked);
              setConfirmOverride(false);
            }}
          />
          <span>دارای ساعت شروع و پایان مشخص</span>
        </label>

        {hasTime && (
          <div className="grid grid-cols-2 gap-3 pt-1">
            <div className="space-y-1">
              <label className="text-xs text-slate-500">ساعت شروع</label>
              <Input
                name="startTime"
                dir="ltr"
                className="text-left"
                value={startTime}
                onChange={(e) => {
                  setStartTime(e.target.value);
                  setConfirmOverride(false);
                }}
                placeholder="09:00"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-slate-500">ساعت پایان</label>
              <Input
                name="endTime"
                dir="ltr"
                className="text-left"
                value={endTime}
                onChange={(e) => {
                  setEndTime(e.target.value);
                  setConfirmOverride(false);
                }}
                placeholder="11:00"
              />
            </div>
          </div>
        )}
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
          افراد اعزامی
        </label>
        <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto rounded-xl border border-slate-200 p-2 dark:border-slate-700">
          {employees.length === 0 ? (
            <p className="text-xs text-slate-400">نیروی فعالی ثبت نشده است.</p>
          ) : (
            employees.map((emp) => {
              const active = selectedAssignees.includes(emp.id);
              return (
                <button
                  key={emp.id}
                  type="button"
                  onClick={() => toggleAssignee(emp.id)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? "bg-blue-600 text-white"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                  }`}
                >
                  {emp.label}
                </button>
              );
            })
          )}
        </div>

        {capacityPreview.length > 0 && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-[11px] space-y-1.5 dark:border-slate-800 dark:bg-slate-800/50">
            <p className="font-semibold text-slate-700 dark:text-slate-200">
              وضعیت ظرفیت در این روز:
            </p>
            {capacityPreview.map((item) => (
              <div key={item.employeeId} className="space-y-0.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium text-slate-800 dark:text-slate-100">
                    {item.employeeName}
                  </span>
                  {item.isWorkingDay ? (
                    <span className="text-slate-500 dark:text-slate-400">
                      آزاد: {formatMinutesLabel(item.freeMinutes)}
                      {item.freeSlots.length > 0
                        ? ` (${item.freeSlots.map(toPersianDigits).join("، ")})`
                        : " (پر)"}
                    </span>
                  ) : (
                    <span className="text-amber-600 dark:text-amber-400">
                      روز غیرکاری
                    </span>
                  )}
                </div>
                {item.conflicts.length > 0 && (
                  <p className="text-rose-600 dark:text-rose-400 font-medium">
                    تداخل با:{" "}
                    {item.conflicts
                      .map((c) => `«${c.title}» (${c.timeRange})`)
                      .join("، ")}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            پروژه مرتبط
          </label>
          <SearchableSelect
            name="projectId"
            options={projects}
            disabled={readOnly}
            defaultValue={initial?.projectId ?? ""}
            emptyLabel="بدون پروژه"
            placeholder="جست‌وجو و انتخاب پروژه..."
          />
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            تیم اجرایی
          </label>
          <Select name="teamId" defaultValue={initial?.teamId ?? ""}>
            <option value="">بدون تیم</option>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            اولویت
          </label>
          <Select
            name="priority"
            value={selectedPriority}
            onChange={(e) => setSelectedPriority(e.target.value as Priority)}
          >
            {Object.entries(PRIORITY_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </Select>
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            محل اجرا
          </label>
          <Input
            name="location"
            defaultValue={initial?.location ?? ""}
            placeholder="آدرس محل پروژه یا ماموریت"
          />
        </div>
      </div>

      <div className="space-y-1">
        <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
          رنگ کارت
        </label>
        <div className="flex flex-wrap gap-1.5">
          {TASK_COLOR_PRESETS.map((c) => (
            <button
              key={c.value || "none"}
              type="button"
              onClick={() => setSelectedColor(c.value)}
              className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs cursor-pointer ${
                selectedColor === c.value
                  ? "border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300"
                  : "border-slate-200 dark:border-slate-700"
              }`}
            >
              {c.value && (
                <span
                  className="h-3 w-3 rounded-full"
                  style={{ backgroundColor: c.value }}
                />
              )}
              <span>{c.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-1">
        <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
          توضیحات
        </label>
        <Textarea name="description" defaultValue={initial?.description ?? ""} />
      </div>
      </fieldset>

      {state.requiresOverride && state.conflicts && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 space-y-2 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
          <div className="flex items-center gap-1.5 font-bold">
            <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
            <span>هشدار تداخل زمانی برنامه‌ها</span>
          </div>
          <ul className="list-disc ps-4 space-y-1">
            {state.conflicts.map((c, idx) => (
              <li key={`${c.conflictingEventId}-${c.employeeId}-${idx}`}>
                <strong>{c.employeeName}</strong> در برنامه «{c.conflictingTitle}» (
                {c.timeRange}) مشغول است.
              </li>
            ))}
          </ul>
          <Input
            name="overrideConflictNote"
            placeholder="توضیح یا دلیل عبور از تداخل (اختیاری)..."
          />
          <label className="flex items-center gap-2 font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={confirmOverride}
              onChange={(e) => setConfirmOverride(e.target.checked)}
            />
            <span>با آگاهی از تداخل، ثبت نهایی انجام شود</span>
          </label>
        </div>
      )}

      {state.error && !state.requiresOverride && (
        <div className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
          {state.error}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
        <div className="flex flex-wrap items-center gap-1">
          {initial?.id && !readOnly && (
            <>
              <ConfirmDialog
                triggerLabel="حذف برنامه"
                triggerIcon={<Trash2 className="h-3.5 w-3.5" />}
                triggerVariant="ghost"
                triggerClassName="text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-950/40"
                title="حذف برنامه"
                description={`آیا از حذف برنامه «${initial.title ?? ""}» مطمئن هستید؟ (به سطل زباله منتقل می‌شود)`}
                confirmLabel="حذف شود"
                onConfirm={async () => {
                  await archiveScheduleEventAction(initial.id!);
                  onSuccess?.();
                }}
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setConvertOpen(true)}
                className="text-blue-600 hover:bg-blue-50 hover:text-blue-700 dark:text-blue-400 dark:hover:bg-blue-950/40"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
                <span>تبدیل به تسک</span>
              </Button>
            </>
          )}
        </div>
        <div className="flex gap-2">
          {onCancel && (
            <Button type="button" variant="outline" onClick={onCancel}>
              {readOnly ? "بستن" : "انصراف"}
            </Button>
          )}
          {!readOnly && (
            <Button type="submit" disabled={pending}>
              {pending
                ? "در حال ذخیره..."
                : confirmOverride
                  ? "ثبت با وجود تداخل"
                  : initial?.id
                    ? "ذخیره تغییرات"
                    : "ثبت برنامه"}
            </Button>
          )}
        </div>
      </div>
    </form>

    {initial?.id && !readOnly && (
      <ConvertEntityModal
        open={convertOpen}
        onClose={() => setConvertOpen(false)}
        source={{
          kind: "SCHEDULE_EVENT",
          id: initial.id,
          title: initial.title ?? "",
          projectId: initial.projectId ?? null,
          priority: selectedPriority,
          color: selectedColor || null,
          eventDateJalali: eventDate,
          status: initial.status ?? "PLANNED",
        }}
        projects={projects}
        statuses={statuses}
        redirectOnSuccess={redirectAfterConvert}
        onSuccess={() => onSuccess?.()}
      />
    )}
    </>
  );
}

export function ScheduleEventModal({
  open,
  onClose,
  readOnlyHeader,
  ...props
}: ScheduleEventFormBodyProps & {
  open: boolean;
  onClose: () => void;
  readOnlyHeader?: ReactNode;
}) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/50" onClick={onClose} />
      <div className="relative w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            {props.readOnly
              ? "نسخه قبلی برنامه اجرایی (فقط خواندنی)"
              : props.initial?.id
                ? "ویرایش برنامه اجرایی"
                : "ثبت برنامه اجرایی جدید"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600"
            aria-label="بستن"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {props.readOnly && readOnlyHeader}
        <ScheduleEventFormBody
          {...props}
          onSuccess={() => onClose()}
          onCancel={onClose}
        />
      </div>
    </div>
  );
}
