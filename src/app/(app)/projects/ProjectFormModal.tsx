"use client";

import { useActionState, useEffect, type ReactNode } from "react";
import { X } from "lucide-react";
import type { Priority, ProjectStatus } from "@prisma/client";
import { PRIORITY_LABELS, PROJECT_STATUS_LABELS } from "@/lib/labels";
import type { ActionState } from "@/modules/auth/actions";
import { saveProjectAction } from "@/modules/projects/actions";
import { JalaliDatePicker } from "@/components/jalali/JalaliDatePicker";
import { Button, Input, Select, Textarea } from "@/components/ui/primitives";

export interface EditableProject {
  id: string;
  code: string;
  name: string;
  clientName: string;
  projectType: string | null;
  address: string | null;
  description: string | null;
  startDateJalali: string;
  expectedEndDateJalali: string;
  actualEndDateJalali: string;
  status: ProjectStatus;
  priority: Priority;
}

interface ProjectFormModalProps {
  open: boolean;
  editing?: EditableProject;
  readOnly?: boolean;
  readOnlyHeader?: ReactNode;
  onClose: () => void;
}

const INITIAL_STATE: ActionState = {};

export function ProjectFormModal({
  open,
  editing,
  readOnly = false,
  readOnlyHeader,
  onClose,
}: ProjectFormModalProps) {
  const [state, formAction, pending] = useActionState(
    saveProjectAction,
    INITIAL_STATE
  );

  useEffect(() => {
    if (state.success) {
      onClose();
    }
  }, [state, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/50" onClick={onClose} />
      <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            {readOnly
              ? "نسخه قبلی پروژه (فقط خواندنی)"
              : editing
                ? "ویرایش پروژه"
                : "ثبت پروژه جدید"}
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

        {readOnly && readOnlyHeader}

        <form action={formAction} className="space-y-3">
          <fieldset
            disabled={readOnly}
            className="space-y-3 disabled:opacity-90"
          >
          {editing && <input type="hidden" name="id" value={editing.id} />}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                کد پروژه *
              </label>
              <Input
                name="code"
                required
                dir="ltr"
                className="text-left uppercase"
                placeholder="PRJ-1405-01"
                defaultValue={editing?.code ?? ""}
              />
            </div>

            <div className="space-y-1 sm:col-span-2">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                نام پروژه *
              </label>
              <Input
                name="name"
                required
                placeholder="مثلاً راه‌اندازی شبکه و دوربین سوله ۲"
                defaultValue={editing?.name ?? ""}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                کارفرما / مشتری *
              </label>
              <Input
                name="clientName"
                required
                defaultValue={editing?.clientName ?? ""}
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                نوع پروژه
              </label>
              <Input
                name="projectType"
                placeholder="شبکه، دوربین مداربسته، سرور..."
                defaultValue={editing?.projectType ?? ""}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                وضعیت
              </label>
              <Select name="status" defaultValue={editing?.status ?? "ACTIVE"}>
                {Object.entries(PROJECT_STATUS_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label}
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                اولویت
              </label>
              <Select
                name="priority"
                defaultValue={editing?.priority ?? "MEDIUM"}
              >
                {Object.entries(PRIORITY_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                تاریخ شروع
              </label>
              <JalaliDatePicker
                name="startDate"
                disabled={readOnly}
                defaultValue={editing?.startDateJalali ?? ""}
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                پایان پیش‌بینی‌شده
              </label>
              <JalaliDatePicker
                name="expectedEndDate"
                disabled={readOnly}
                defaultValue={editing?.expectedEndDateJalali ?? ""}
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                پایان واقعی
              </label>
              <JalaliDatePicker
                name="actualEndDate"
                disabled={readOnly}
                defaultValue={editing?.actualEndDateJalali ?? ""}
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              آدرس محل اجرا
            </label>
            <Input name="address" defaultValue={editing?.address ?? ""} />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              توضیحات
            </label>
            <Textarea
              name="description"
              defaultValue={editing?.description ?? ""}
            />
          </div>
          </fieldset>

          {state.error && (
            <div className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
              {state.error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose}>
              {readOnly ? "بستن" : "انصراف"}
            </Button>
            {!readOnly && (
              <Button type="submit" disabled={pending}>
                {pending ? "در حال ذخیره..." : "ذخیره پروژه"}
              </Button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
