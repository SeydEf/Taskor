"use client";

import { usePathname, useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { AlertTriangle, ArrowLeftRight } from "lucide-react";
import type { Priority, ScheduleStatus } from "@prisma/client";
import {
  PRIORITY_LABELS,
  SCHEDULE_STATUS_LABELS,
  TASK_COLOR_PRESETS,
} from "@/lib/labels";
import { markConvertingSourcePath } from "@/lib/nav-history";
import {
  convertScheduleToTaskAction,
  convertTaskToScheduleAction,
  type ConvertActionState,
} from "@/modules/conversion/actions";
import { JalaliDatePicker } from "@/components/jalali/JalaliDatePicker";
import { AssigneeCapacityPicker } from "@/components/shared/AssigneeCapacityPicker";
import { Button, Input, Select } from "@/components/ui/primitives";
import { ResponsiveSheet } from "@/components/ui/ResponsiveSheet";
import { SearchableSelect } from "@/components/ui/SearchableSelect";
import type { LookupOption, TaskStatusOption } from "./TaskFormModal";

export type ConvertSourceItem =
  | {
      kind: "TASK";
      id: string;
      title: string;
      projectId: string;
      priority: Priority;
      color: string | null;
      startDateJalali: string;
      deadlineJalali: string;
      assigneeIds?: string[];
    }
  | {
      kind: "SCHEDULE_EVENT";
      id: string;
      title: string;
      projectId: string | null;
      priority: Priority;
      color: string | null;
      eventDateJalali: string;
      status: ScheduleStatus;
      assigneeIds?: string[];
    };

interface ConvertEntityModalProps {
  open: boolean;
  onClose: () => void;
  source: ConvertSourceItem | null;
  projects: LookupOption[];
  employees?: LookupOption[];
  statuses?: TaskStatusOption[];
  defaultDateJalali?: string;
  redirectOnSuccess?: boolean;
  onSuccess?: () => void;
}

const INITIAL_STATE: ConvertActionState = {};

export function ConvertEntityModal({
  open,
  onClose,
  source,
  projects,
  employees = [],
  statuses = [],
  defaultDateJalali = "",
  redirectOnSuccess = false,
  onSuccess,
}: ConvertEntityModalProps) {
  const router = useRouter();
  const pathname = usePathname();
  const isTaskSource = source?.kind === "TASK";
  const action = isTaskSource
    ? convertTaskToScheduleAction
    : convertScheduleToTaskAction;

  const [state, formAction, pending] = useActionState(action, INITIAL_STATE);
  const [priority, setPriority] = useState<Priority>(source?.priority ?? "MEDIUM");
  const [selectedColor, setSelectedColor] = useState<string>(source?.color ?? "");
  const [selectedAssignees, setSelectedAssignees] = useState<string[]>(
    source?.assigneeIds ?? []
  );
  const [eventDate, setEventDate] = useState<string>(defaultDateJalali);
  const [hasTime, setHasTime] = useState(false);
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("11:00");
  const [confirmOverride, setConfirmOverride] = useState(false);

  useEffect(() => {
    if (!source) return;
    setPriority(source.priority);
    setSelectedColor(source.color ?? "");
    setSelectedAssignees(source.assigneeIds ?? []);
    setEventDate(
      source.kind === "TASK"
        ? source.deadlineJalali || source.startDateJalali || defaultDateJalali
        : source.eventDateJalali
    );
    setHasTime(false);
    setStartTime("09:00");
    setEndTime("11:00");
    setConfirmOverride(false);
  }, [source, defaultDateJalali]);

  function toggleAssignee(id: string) {
    setSelectedAssignees((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
    setConfirmOverride(false);
  }

  useEffect(() => {
    if (!state.success) return;
    onSuccess?.();
    onClose();
    if (!redirectOnSuccess) {
      router.refresh();
    }
  }, [state.success, redirectOnSuccess, onClose, onSuccess, router]);

  if (!open || !source) return null;

  const formId = "convert-entity-modal-form";

  return (
    <ResponsiveSheet
      open
      onClose={onClose}
      title={
        <span className="inline-flex items-center gap-2">
          <ArrowLeftRight className="h-4 w-4 text-blue-600" />
          <span>
            {isTaskSource
              ? "تبدیل تسک به برنامه اجرایی"
              : "تبدیل برنامه اجرایی به تسک"}
          </span>
        </span>
      }
      maxWidthClass="sm:max-w-lg"
      zIndexClass="z-[60]"
      footer={
        <div className="flex items-center gap-2 sm:justify-end">
          <Button
            type="button"
            variant="outline"
            className="h-11 flex-1 sm:h-10 sm:flex-none"
            onClick={onClose}
          >
            انصراف
          </Button>
          <Button
            type="submit"
            form={formId}
            className="h-11 flex-[2] sm:h-10 sm:flex-none"
            disabled={pending || (!isTaskSource && projects.length === 0)}
          >
            {pending ? "در حال تبدیل..." : "تایید و تبدیل"}
          </Button>
        </div>
      }
    >
      <p className="mb-3 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
        عنوان: <span className="font-semibold">{source.title}</span> — اطلاعات،
        توضیحات، مسئولان و فایل‌های پیوست منتقل و مورد فعلی جایگزین می‌شود.
      </p>

      <form
        id={formId}
        action={formAction}
        onSubmit={() => {
          if (redirectOnSuccess) {
            markConvertingSourcePath(pathname);
          }
        }}
        className="space-y-3"
      >
          <input
            type="hidden"
            name={isTaskSource ? "taskId" : "eventId"}
            value={source.id}
          />
          <input type="hidden" name="color" value={selectedColor} />
          <input
            type="hidden"
            name="redirectOnSuccess"
            value={redirectOnSuccess ? "true" : "false"}
          />
          <input
            type="hidden"
            name="confirmConflictOverride"
            value={confirmOverride ? "true" : "false"}
          />

          {isTaskSource ? (
            <>
              <input
                type="hidden"
                name="hasTime"
                value={hasTime ? "true" : "false"}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    تاریخ اجرا *
                  </label>
                  <JalaliDatePicker
                    name="eventDate"
                    value={eventDate}
                    onChange={(v) => {
                      setEventDate(v);
                      setConfirmOverride(false);
                    }}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    وضعیت برنامه
                  </label>
                  <Select name="status" defaultValue="PLANNED">
                    {Object.entries(SCHEDULE_STATUS_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v.label}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 p-3 space-y-2.5 dark:border-slate-800">
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hasTime}
                    onChange={(e) => {
                      setHasTime(e.target.checked);
                      setConfirmOverride(false);
                    }}
                    className="rounded border-slate-300"
                  />
                  <span>دارای ساعت شروع و پایان مشخص</span>
                </label>

                {hasTime && (
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <label className="text-[11px] text-slate-500">ساعت شروع</label>
                      <Input
                        name="startTime"
                        type="time"
                        value={startTime}
                        onChange={(e) => {
                          setStartTime(e.target.value);
                          setConfirmOverride(false);
                        }}
                        dir="ltr"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] text-slate-500">ساعت پایان</label>
                      <Input
                        name="endTime"
                        type="time"
                        value={endTime}
                        onChange={(e) => {
                          setEndTime(e.target.value);
                          setConfirmOverride(false);
                        }}
                        dir="ltr"
                      />
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    پروژه *
                  </label>
                  <SearchableSelect
                    name="projectId"
                    required
                    disabled={projects.length === 0}
                    options={projects}
                    defaultValue={source.projectId ?? projects[0]?.id ?? ""}
                    placeholder={
                      projects.length === 0
                        ? "پروژه‌ای موجود نیست"
                        : "جست‌وجو و انتخاب پروژه..."
                    }
                  />
                </div>

                {statuses.length > 0 && (
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      ستون وضعیت تسک
                    </label>
                    <Select name="statusId" defaultValue={statuses[0]?.id ?? ""}>
                      {statuses.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </Select>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    تاریخ شروع (اختیاری)
                  </label>
                  <JalaliDatePicker
                    name="startDate"
                    defaultValue={source.eventDateJalali}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    مهلت انجام (اختیاری)
                  </label>
                  <JalaliDatePicker name="deadline" defaultValue="" />
                </div>
              </div>
            </>
          )}

          <AssigneeCapacityPicker
            label={isTaskSource ? "افراد اعزامی" : "مسئول یا مسئولان"}
            employees={employees}
            selectedIds={selectedAssignees}
            onToggle={toggleAssignee}
            capacityQuery={undefined}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                اولویت
              </label>
              <Select
                name="priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as Priority)}
              >
                {Object.entries(PRIORITY_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label}
                  </option>
                ))}
              </Select>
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

          {state.requiresOverride && state.conflicts && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 space-y-2 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200">
              <div className="flex items-center gap-1.5 font-bold">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                <span>تداخل زمانی شناسایی شد</span>
              </div>
              <ul className="list-disc ps-4 space-y-1">
                {state.conflicts.map((c, idx) => (
                  <li key={idx}>
                    {c.employeeName}: «{c.conflictingTitle}» ({c.timeRange})
                  </li>
                ))}
              </ul>
              <label className="flex items-center gap-2 font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={confirmOverride}
                  onChange={(e) => setConfirmOverride(e.target.checked)}
                />
                <span>تایید تبدیل با وجود تداخل</span>
              </label>
            </div>
          )}

          {state.error && !state.requiresOverride && (
            <div className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
              {state.error}
            </div>
          )}
        </form>
    </ResponsiveSheet>
  );
}
