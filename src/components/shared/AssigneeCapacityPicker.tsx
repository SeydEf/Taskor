"use client";

import { useEffect, useState } from "react";
import { toPersianDigits } from "@/lib/persian";
import type { LookupOption } from "./TaskFormModal";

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

interface AssigneeCapacityPickerProps {
  label?: string;
  employees: LookupOption[];
  selectedIds: string[];
  onToggle: (id: string) => void;
  disabled?: boolean;
  capacityQuery?: {
    eventDate: string;
    hasTime: boolean;
    startTime: string;
    endTime: string;
    excludeEventId?: string;
  };
}

/**
 * Pill selector for assignees with optional live daily capacity and conflict preview.
 */
export function AssigneeCapacityPicker({
  label = "افراد اعزامی",
  employees,
  selectedIds,
  onToggle,
  disabled = false,
  capacityQuery,
}: AssigneeCapacityPickerProps) {
  const [capacityPreview, setCapacityPreview] = useState<CapacityPreviewItem[]>(
    []
  );

  const eventDate = capacityQuery?.eventDate ?? "";
  const hasTime = capacityQuery?.hasTime ?? false;
  const startTime = capacityQuery?.startTime ?? "";
  const endTime = capacityQuery?.endTime ?? "";
  const excludeEventId = capacityQuery?.excludeEventId ?? "";
  const hasCapacityQuery = Boolean(capacityQuery);

  useEffect(() => {
    if (!hasCapacityQuery || disabled || !eventDate || selectedIds.length === 0) {
      setCapacityPreview([]);
      return;
    }

    const controller = new AbortController();
    const params = new URLSearchParams({
      date: eventDate,
      employeeIds: selectedIds.join(","),
    });
    if (hasTime && startTime && endTime) {
      params.set("startTime", startTime);
      params.set("endTime", endTime);
    }
    if (excludeEventId) {
      params.set("excludeEventId", excludeEventId);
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
  }, [
    hasCapacityQuery,
    disabled,
    eventDate,
    hasTime,
    startTime,
    endTime,
    excludeEventId,
    selectedIds,
  ]);

  return (
    <div className="space-y-1.5">
      {selectedIds.map((id) => (
        <input key={id} type="hidden" name="assigneeIds" value={id} />
      ))}

      <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
        {label}
      </label>

      <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto rounded-xl border border-slate-200 p-2 dark:border-slate-700">
        {employees.length === 0 ? (
          <p className="text-xs text-slate-400">نیروی فعالی ثبت نشده است.</p>
        ) : (
          employees.map((emp) => {
            const active = selectedIds.includes(emp.id);
            return (
              <button
                key={emp.id}
                type="button"
                disabled={disabled}
                onClick={() => onToggle(emp.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer disabled:cursor-default ${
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
  );
}
