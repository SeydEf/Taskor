"use client";

import { useActionState, useEffect, type ReactNode } from "react";
import { X } from "lucide-react";
import type { InvoiceStatus } from "@prisma/client";
import { INVOICE_STATUS_LABELS } from "@/lib/labels";
import type { ActionState } from "@/modules/auth/actions";
import { saveInvoiceAction } from "@/modules/invoices/actions";
import { JalaliDatePicker } from "@/components/jalali/JalaliDatePicker";
import type { LookupOption } from "@/components/shared/TaskFormModal";
import { Button, Input, Select, Textarea } from "@/components/ui/primitives";
import { SearchableSelect } from "@/components/ui/SearchableSelect";

export interface EditableInvoice {
  id: string;
  invoiceNumber: string;
  vendor: string;
  deliveredBy: string | null;
  issuedAtJalali: string;
  receivedAtJalali: string;
  amount: string;
  currency: string;
  category: string | null;
  description: string | null;
  managerNotes: string | null;
  handedToCommerceAtJalali: string;
  commerceReceiver: string | null;
  handedToAccountingAtJalali: string;
  accountingReceiver: string | null;
  status: InvoiceStatus;
  projectId: string | null;
}

interface InvoiceFormModalProps {
  open: boolean;
  editing?: EditableInvoice;
  readOnly?: boolean;
  readOnlyHeader?: ReactNode;
  onClose: () => void;
  projects: LookupOption[];
  todayJalali: string;
}

const INITIAL_STATE: ActionState = {};

export function InvoiceFormModal({
  open,
  editing,
  readOnly = false,
  readOnlyHeader,
  onClose,
  projects,
  todayJalali,
}: InvoiceFormModalProps) {
  const [state, formAction, pending] = useActionState(
    saveInvoiceAction,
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
              ? "نسخه قبلی فاکتور (فقط خواندنی)"
              : editing
                ? "ویرایش فاکتور"
                : "ثبت فاکتور جدید"}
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
              <label className="text-xs font-medium">شماره فاکتور *</label>
              <Input
                name="invoiceNumber"
                required
                dir="ltr"
                className="text-left"
                defaultValue={editing?.invoiceNumber ?? ""}
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <label className="text-xs font-medium">فروشنده / تامین‌کننده *</label>
              <Input
                name="vendor"
                required
                defaultValue={editing?.vendor ?? ""}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium">مبلغ (تومان، عدد صحیح) *</label>
              <Input
                name="amount"
                required
                dir="ltr"
                className="text-left"
                placeholder="1500000"
                defaultValue={editing?.amount ?? ""}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">واحد پول</label>
              <Select name="currency" defaultValue={editing?.currency ?? "TOMAN"}>
                <option value="TOMAN">تومان</option>
                <option value="IRR">ریال</option>
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">وضعیت</label>
              <Select name="status" defaultValue={editing?.status ?? "INITIAL"}>
                {Object.entries(INVOICE_STATUS_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium">تاریخ صدور</label>
              <JalaliDatePicker
                name="issuedAt"
                disabled={readOnly}
                defaultValue={editing?.issuedAtJalali ?? ""}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">تاریخ دریافت</label>
              <JalaliDatePicker
                name="receivedAt"
                disabled={readOnly}
                defaultValue={editing?.receivedAtJalali ?? todayJalali}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">تحویل‌دهنده</label>
              <Input
                name="deliveredBy"
                defaultValue={editing?.deliveredBy ?? ""}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium">دسته‌بندی خرید</label>
              <Input
                name="category"
                placeholder="تجهیزات، مصرفی، حمل‌ونقل..."
                defaultValue={editing?.category ?? ""}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">پروژه مرتبط</label>
              <SearchableSelect
                name="projectId"
                options={projects}
                disabled={readOnly}
                defaultValue={editing?.projectId ?? ""}
                emptyLabel="بدون پروژه"
                placeholder="جست‌وجو و انتخاب پروژه..."
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
            <div className="space-y-1">
              <label className="text-xs font-medium">تاریخ تحویل به بازرگانی</label>
              <JalaliDatePicker
                name="handedToCommerceAt"
                disabled={readOnly}
                defaultValue={editing?.handedToCommerceAtJalali ?? ""}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">تحویل‌گیرنده بازرگانی</label>
              <Input
                name="commerceReceiver"
                defaultValue={editing?.commerceReceiver ?? ""}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">تاریخ تحویل به حسابداری</label>
              <JalaliDatePicker
                name="handedToAccountingAt"
                disabled={readOnly}
                defaultValue={editing?.handedToAccountingAtJalali ?? ""}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">تحویل‌گیرنده حسابداری</label>
              <Input
                name="accountingReceiver"
                defaultValue={editing?.accountingReceiver ?? ""}
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium">شرح خرید</label>
            <Textarea
              name="description"
              defaultValue={editing?.description ?? ""}
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium">توضیحات مدیر پروژه</label>
            <Textarea
              name="managerNotes"
              defaultValue={editing?.managerNotes ?? ""}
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
                {pending ? "در حال ذخیره..." : "ذخیره فاکتور"}
              </Button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
