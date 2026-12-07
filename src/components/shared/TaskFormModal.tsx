"use client";

import Link from "next/link";
import { useActionState, useEffect, useState, type ReactNode } from "react";
import { ArrowLeftRight, X } from "lucide-react";
import type { Priority } from "@prisma/client";
import { PRIORITY_LABELS, TASK_COLOR_PRESETS } from "@/lib/labels";
import type { ActionState } from "@/modules/auth/actions";
import { createTaskAction, updateTaskAction } from "@/modules/tasks/actions";
import { JalaliDatePicker } from "@/components/jalali/JalaliDatePicker";
import { ConvertEntityModal } from "@/components/shared/ConvertEntityModal";
import { Button, Input, Select, Textarea } from "@/components/ui/primitives";
import { SearchableSelect } from "@/components/ui/SearchableSelect";

export interface LookupOption {
  id: string;
  label: string;
}

export interface TaskStatusOption {
  id: string;
  name: string;
  color: string;
}

export interface EditableTaskData {
  id: string;
  title: string;
  description: string | null;
  projectId: string;
  teamId: string | null;
  statusId: string;
  priority: Priority;
  color: string | null;
  location: string | null;
  startDateJalali: string;
  deadlineJalali: string;
  assigneeIds: string[];
}

interface TaskFormBodyProps {
  projects: LookupOption[];
  employees: LookupOption[];
  teams: LookupOption[];
  statuses?: TaskStatusOption[];
  editing?: EditableTaskData;
  readOnly?: boolean;
  quickMode?: boolean;
  redirectAfterConvert?: boolean;
  onSuccess?: (createdTaskId?: string) => void;
  onCancel?: () => void;
}

const INITIAL_STATE: ActionState & { createdTaskId?: string } = {};

export function TaskFormBody({
  projects,
  employees,
  teams,
  statuses,
  editing,
  readOnly = false,
  quickMode = false,
  redirectAfterConvert = false,
  onSuccess,
  onCancel,
}: TaskFormBodyProps) {
  const action = editing ? updateTaskAction : createTaskAction;
  const [state, formAction, pending] = useActionState(action, INITIAL_STATE);
  const [selectedAssignees, setSelectedAssignees] = useState<string[]>(
    editing?.assigneeIds ?? []
  );
  const [selectedColor, setSelectedColor] = useState<string>(
    editing?.color ?? ""
  );
  const [showMore, setShowMore] = useState(!quickMode || Boolean(editing));
  const [convertOpen, setConvertOpen] = useState(false);

  useEffect(() => {
    if (state.success) {
      onSuccess?.((state as { createdTaskId?: string }).createdTaskId);
    }
  }, [state, onSuccess]);

  function toggleAssignee(id: string) {
    setSelectedAssignees((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  return (
    <>
    <form action={formAction} className="space-y-3">
      <fieldset disabled={readOnly} className="space-y-3 disabled:opacity-90">
      {editing && <input type="hidden" name="id" value={editing.id} />}
      <input type="hidden" name="color" value={selectedColor} />
      {selectedAssignees.map((id) => (
        <input key={id} type="hidden" name="assigneeIds" value={id} />
      ))}

      <div className="space-y-1">
        <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
          عنوان تسک *
        </label>
        <Input
          name="title"
          required
          autoFocus
          placeholder="مثلاً نصب سوئیچ و پچ‌پنل طبقه سوم"
          defaultValue={editing?.title ?? ""}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            پروژه *
          </label>
          <SearchableSelect
            name="projectId"
            required
            disabled={readOnly || projects.length === 0}
            options={projects}
            defaultValue={editing?.projectId ?? projects[0]?.id ?? ""}
            placeholder={
              projects.length === 0
                ? "ابتدا پروژه ثبت کنید"
                : "جست‌وجو و انتخاب پروژه..."
            }
          />
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            مهلت انجام (Deadline)
          </label>
          <JalaliDatePicker
            name="deadline"
            disabled={readOnly}
            defaultValue={editing?.deadlineJalali ?? ""}
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
          مسئول یا مسئولان
        </label>
        {employees.length === 0 ? (
          <p className="text-xs text-slate-400">نیروی فعالی ثبت نشده است.</p>
        ) : (
          <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto rounded-xl border border-slate-200 p-2 dark:border-slate-700">
            {employees.map((emp) => {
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
            })}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            اولویت
          </label>
          <Select name="priority" defaultValue={editing?.priority ?? "MEDIUM"}>
            {Object.entries(PRIORITY_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </Select>
        </div>

        {statuses && statuses.length > 0 && !quickMode && (
          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              وضعیت
            </label>
            <Select
              name="statusId"
              defaultValue={editing?.statusId ?? statuses[0].id}
            >
              {statuses.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.name}
                </option>
              ))}
            </Select>
          </div>
        )}
      </div>

      {quickMode && !showMore && (
        <button
          type="button"
          onClick={() => setShowMore(true)}
          className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
        >
          + گزینه‌های بیشتر (توضیحات، رنگ، محل اجرا، تیم)
        </button>
      )}

      {showMore && (
        <div className="space-y-3 pt-1 border-t border-slate-100 dark:border-slate-800">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                تیم مرتبط
              </label>
              <Select name="teamId" defaultValue={editing?.teamId ?? ""}>
                <option value="">بدون تیم</option>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </Select>
            </div>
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
                محل اجرا
              </label>
              <Input
                name="location"
                defaultValue={editing?.location ?? ""}
                placeholder="آدرس یا واحد..."
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              رنگ کارت
            </label>
            <div className="flex flex-wrap items-center gap-2">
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
            <Textarea
              name="description"
              defaultValue={editing?.description ?? ""}
            />
          </div>
        </div>
      )}
      </fieldset>

      {state.error && (
        <div className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
          {state.error}
        </div>
      )}

      <div className="flex items-center justify-between gap-2 pt-2">
        {editing && !readOnly ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setConvertOpen(true)}
            className="text-blue-600 hover:bg-blue-50 hover:text-blue-700 dark:text-blue-400 dark:hover:bg-blue-950/40"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
            <span>تبدیل به برنامه اجرایی</span>
          </Button>
        ) : quickMode && !readOnly ? (
          <Link
            href="/tasks"
            onClick={onCancel}
            className="text-xs text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
          >
            رفتن به برد کانبان
          </Link>
        ) : (
          <span />
        )}
        <div className="flex gap-2">
          {onCancel && (
            <Button type="button" variant="outline" onClick={onCancel}>
              {readOnly ? "بستن" : "انصراف"}
            </Button>
          )}
          {!readOnly && (
            <Button type="submit" disabled={pending || projects.length === 0}>
              {pending ? "در حال ذخیره..." : editing ? "ذخیره تغییرات" : "ثبت تسک"}
            </Button>
          )}
        </div>
      </div>
    </form>

    {editing && !readOnly && (
      <ConvertEntityModal
        open={convertOpen}
        onClose={() => setConvertOpen(false)}
        source={{
          kind: "TASK",
          id: editing.id,
          title: editing.title,
          projectId: editing.projectId,
          priority: editing.priority,
          color: editing.color,
          startDateJalali: editing.startDateJalali,
          deadlineJalali: editing.deadlineJalali,
          assigneeIds: selectedAssignees,
        }}
        projects={projects}
        employees={employees}
        statuses={statuses}
        redirectOnSuccess={redirectAfterConvert}
        onSuccess={() => onSuccess?.()}
      />
    )}
    </>
  );
}

export function TaskFormModal({
  open,
  onClose,
  readOnlyHeader,
  ...props
}: TaskFormBodyProps & {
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
              ? "نسخه قبلی تسک (فقط خواندنی)"
              : props.editing
                ? "ویرایش تسک"
                : "ثبت تسک جدید"}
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
        <TaskFormBody {...props} onSuccess={() => onClose()} onCancel={onClose} />
      </div>
    </div>
  );
}
