"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ScheduleEventFormBody } from "@/components/shared/ScheduleEventModal";
import {
  TaskFormBody,
  type LookupOption,
  type TaskStatusOption,
} from "@/components/shared/TaskFormModal";
import { ResponsiveSheet } from "@/components/ui/ResponsiveSheet";

export interface GlobalLookupOptions {
  projects: LookupOption[];
  employees: LookupOption[];
  teams: LookupOption[];
  tasks?: LookupOption[];
  statuses?: TaskStatusOption[];
  todayJalali: string;
}

interface QuickAddModalProps {
  open: boolean;
  onClose: () => void;
  lookups: GlobalLookupOptions;
}

export function QuickAddModal({ open, onClose, lookups }: QuickAddModalProps) {
  const [tab, setTab] = useState<"task" | "schedule">("schedule");

  useEffect(() => {
    if (open) {
      setTab("schedule");
    }
  }, [open]);

  return (
    <ResponsiveSheet
      open={open}
      onClose={onClose}
      title="ثبت سریع"
      headerBadge={
        <div className="flex rounded-xl bg-slate-100 p-1 text-xs dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setTab("schedule")}
            className={`rounded-lg px-3 py-1 font-medium cursor-pointer ${
              tab === "schedule"
                ? "bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white"
                : "text-slate-500"
            }`}
          >
            برنامه اجرایی
          </button>
          <button
            type="button"
            onClick={() => setTab("task")}
            className={`rounded-lg px-3 py-1 font-medium cursor-pointer ${
              tab === "task"
                ? "bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white"
                : "text-slate-500"
            }`}
          >
            تسک
          </button>
        </div>
      }
      maxWidthClass="sm:max-w-xl"
    >
      {tab === "task" ? (
        lookups.projects.length === 0 ? (
          <div className="py-6 text-center space-y-3">
            <p className="text-sm text-slate-600 dark:text-slate-300">
              برای ثبت تسک، ابتدا باید حداقل یک پروژه در سامانه تعریف شده باشد.
            </p>
            <Link
              href="/projects"
              onClick={onClose}
              className="inline-flex h-10 items-center rounded-xl bg-blue-600 px-4 text-sm font-medium text-white hover:bg-blue-700"
            >
              ثبت اولین پروژه
            </Link>
          </div>
        ) : (
          <TaskFormBody
            projects={lookups.projects}
            employees={lookups.employees}
            teams={lookups.teams}
            quickMode
            onSuccess={onClose}
            onCancel={onClose}
          />
        )
      ) : (
        <ScheduleEventFormBody
          projects={lookups.projects}
          employees={lookups.employees}
          teams={lookups.teams}
          defaultDateJalali={lookups.todayJalali}
          onSuccess={onClose}
          onCancel={onClose}
        />
      )}

      <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span>دسترسی مستقیم:</span>
        <div className="flex flex-wrap gap-3">
          <Link href="/projects" onClick={onClose} className="hover:text-blue-600">
            پروژه جدید
          </Link>
          <Link href="/equipment" onClick={onClose} className="hover:text-blue-600">
            ثبت تجهیز
          </Link>
          <Link href="/invoices" onClick={onClose} className="hover:text-blue-600">
            ثبت فاکتور
          </Link>
        </div>
      </div>
    </ResponsiveSheet>
  );
}
