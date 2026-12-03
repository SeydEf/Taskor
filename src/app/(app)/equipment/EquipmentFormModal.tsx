"use client";

import { useActionState, useEffect } from "react";
import { X } from "lucide-react";
import type { EquipmentStatus } from "@prisma/client";
import { EQUIPMENT_STATUS_LABELS } from "@/lib/labels";
import type { ActionState } from "@/modules/auth/actions";
import { saveEquipmentAction } from "@/modules/equipment/actions";
import { JalaliDatePicker } from "@/components/jalali/JalaliDatePicker";
import type { LookupOption } from "@/components/shared/TaskFormModal";
import { Button, Input, Select, Textarea } from "@/components/ui/primitives";

export interface EditableEquipment {
  id: string;
  trackingCode: string;
  name: string;
  category: string | null;
  brand: string | null;
  model: string | null;
  serialNumber: string | null;
  quantity: number;
  appearanceCondition: string | null;
  deliveredBy: string | null;
  receivedBy: string | null;
  receivedAtJalali: string;
  storageLocation: string | null;
  faultDescription: string | null;
  status: EquipmentStatus;
  projectId: string | null;
  taskId: string | null;
}

interface EquipmentFormModalProps {
  open: boolean;
  editing?: EditableEquipment;
  onClose: () => void;
  projects: LookupOption[];
  tasks: LookupOption[];
  categories: string[];
  todayJalali: string;
}

const INITIAL_STATE: ActionState = {};

export function EquipmentFormModal({
  open,
  editing,
  onClose,
  projects,
  tasks,
  categories,
  todayJalali,
}: EquipmentFormModalProps) {
  const [state, formAction, pending] = useActionState(
    saveEquipmentAction,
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
            {editing ? "ویرایش اطلاعات تجهیز" : "ثبت تجهیز یا کالای جدید"}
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

        <form action={formAction} className="space-y-3">
          {editing && <input type="hidden" name="id" value={editing.id} />}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1 sm:col-span-2">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                نام تجهیز *
              </label>
              <Input
                name="name"
                required
                placeholder="مثلاً سوییچ ۲۴ پورت سیسکو / دوربین داهوا"
                defaultValue={editing?.name ?? ""}
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                کد رهگیری (خالی = خودکار)
              </label>
              <Input
                name="trackingCode"
                dir="ltr"
                className="text-left uppercase"
                placeholder="EQ-..."
                defaultValue={editing?.trackingCode ?? ""}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                دسته‌بندی
              </label>
              <Input
                name="category"
                list="equipment-categories"
                placeholder="دوربین، شبکه، سرور..."
                defaultValue={editing?.category ?? ""}
              />
              <datalist id="equipment-categories">
                {categories.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                برند
              </label>
              <Input name="brand" defaultValue={editing?.brand ?? ""} />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                مدل
              </label>
              <Input name="model" defaultValue={editing?.model ?? ""} />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                تعداد *
              </label>
              <Input
                name="quantity"
                dir="ltr"
                className="text-left"
                required
                defaultValue={editing?.quantity ?? 1}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                شماره سریال
              </label>
              <Input
                name="serialNumber"
                dir="ltr"
                className="text-left"
                defaultValue={editing?.serialNumber ?? ""}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                وضعیت فعلی
              </label>
              <Select
                name="status"
                defaultValue={editing?.status ?? "REGISTERED"}
              >
                {Object.entries(EQUIPMENT_STATUS_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                تاریخ ورود
              </label>
              <JalaliDatePicker
                name="receivedAt"
                defaultValue={editing?.receivedAtJalali ?? todayJalali}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                تحویل‌دهنده
              </label>
              <Input
                name="deliveredBy"
                defaultValue={editing?.deliveredBy ?? ""}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                دریافت‌کننده
              </label>
              <Input
                name="receivedBy"
                defaultValue={editing?.receivedBy ?? ""}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                محل نگهداری
              </label>
              <Input
                name="storageLocation"
                placeholder="انبار، میز تعمیرات..."
                defaultValue={editing?.storageLocation ?? ""}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                پروژه مرتبط
              </label>
              <Select name="projectId" defaultValue={editing?.projectId ?? ""}>
                <option value="">بدون پروژه</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                تسک مرتبط
              </label>
              <Select name="taskId" defaultValue={editing?.taskId ?? ""}>
                <option value="">بدون تسک</option>
                {tasks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              وضعیت ظاهری هنگام تحویل
            </label>
            <Input
              name="appearanceCondition"
              defaultValue={editing?.appearanceCondition ?? ""}
              placeholder="سالم، خط و خش، بدون آداپتور..."
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              شرح خرابی یا توضیحات
            </label>
            <Textarea
              name="faultDescription"
              defaultValue={editing?.faultDescription ?? ""}
            />
          </div>

          {state.error && (
            <div className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
              {state.error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose}>
              انصراف
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "در حال ذخیره..." : "ذخیره تجهیز"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
