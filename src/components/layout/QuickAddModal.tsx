"use client";

import Link from "next/link";
import { useState } from "react";
import { X } from "lucide-react";
import { ScheduleEventFormBody } from "@/components/shared/ScheduleEventModal";
import {
  TaskFormBody,
  type LookupOption,
  type TaskStatusOption,
} from "@/components/shared/TaskFormModal";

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
  const [tab, setTab] = useState<"task" | "schedule">("task");

  if (!open) return null;

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/50" onClick={onClose} />
      <div className="relative w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              ثبت سریع
            </h2>
            <div className="flex rounded-xl bg-slate-100 p-1 text-xs dark:bg-slate-800">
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
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600"
            aria-label="بستن"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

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
      </div>
    </div>
  );
}
