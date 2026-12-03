"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { ArrowRight, Edit2, Printer, Trash2 } from "lucide-react";
import { INVOICE_STATUS_LABELS } from "@/lib/labels";
import { formatToman, toPersianDigits } from "@/lib/persian";
import type { ActionState } from "@/modules/auth/actions";
import {
  archiveInvoiceAction,
  transitionInvoiceAction,
} from "@/modules/invoices/actions";
import { JalaliDatePicker } from "@/components/jalali/JalaliDatePicker";
import {
  ActivityFeed,
  type ActivityFeedItem,
} from "@/components/shared/ActivityFeed";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import {
  FileAttachmentsCard,
  type AttachmentRow,
} from "@/components/shared/FileAttachmentsCard";
import type { LookupOption } from "@/components/shared/TaskFormModal";
import {
  Badge,
  Button,
  Card,
  Input,
  Select,
  Textarea,
} from "@/components/ui/primitives";
import {
  InvoiceFormModal,
  type EditableInvoice,
} from "../InvoiceFormModal";

interface InvoiceDetailWorkspaceProps {
  invoice: EditableInvoice & {
    issuedAtLabel: string | null;
    receivedAtLabel: string;
    handedToCommerceAtLabel: string | null;
    handedToAccountingAtLabel: string | null;
    projectLabel: string | null;
  };
  attachments: AttachmentRow[];
  activities: ActivityFeedItem[];
  projects: LookupOption[];
  todayJalali: string;
}

const INITIAL_STATE: ActionState = {};

export function InvoiceDetailWorkspace({
  invoice,
  attachments,
  activities,
  projects,
  todayJalali,
}: InvoiceDetailWorkspaceProps) {
  const [editOpen, setEditOpen] = useState(false);
  const [trState, trAction, trPending] = useActionState(
    transitionInvoiceAction,
    INITIAL_STATE
  );

  const st = INVOICE_STATUS_LABELS[invoice.status];

  return (
    <div className="space-y-5">
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <Link
            href="/invoices"
            className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-700"
          >
            <ArrowRight className="h-3.5 w-3.5" />
            <span>بازگشت به فهرست فاکتورها</span>
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              فاکتور شماره {toPersianDigits(invoice.invoiceNumber)}
            </h1>
            <Badge className={st.className}>{st.label}</Badge>
          </div>
          <p className="text-sm text-slate-500">
            فروشنده: {invoice.vendor}
            {invoice.projectLabel ? ` • ${invoice.projectLabel}` : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" onClick={() => window.print()}>
            <Printer className="h-4 w-4" />
            <span>چاپ</span>
          </Button>
          <Button type="button" variant="outline" onClick={() => setEditOpen(true)}>
            <Edit2 className="h-4 w-4" />
            <span>ویرایش</span>
          </Button>
          <ConfirmDialog
            triggerLabel="حذف"
            triggerIcon={<Trash2 className="h-4 w-4 text-rose-500" />}
            triggerVariant="outline"
            triggerSize="md"
            title="حذف فاکتور"
            description={`آیا از حذف فاکتور شماره «${invoice.invoiceNumber}» مطمئن هستید؟`}
            confirmLabel="حذف شود"
            onConfirm={() => archiveInvoiceAction(invoice.id, true)}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="p-5 lg:col-span-2 space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
              <p className="text-slate-500">مبلغ کل</p>
              <p className="mt-1 font-bold text-sm text-blue-600 dark:text-blue-400">
                {formatToman(BigInt(invoice.amount))}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
              <p className="text-slate-500">تاریخ صدور</p>
              <p className="mt-1 font-semibold text-sm">
                {invoice.issuedAtLabel ?? "—"}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
              <p className="text-slate-500">تاریخ دریافت</p>
              <p className="mt-1 font-semibold text-sm">
                {invoice.receivedAtLabel}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
              <p className="text-slate-500">تحویل‌دهنده</p>
              <p className="mt-1 font-semibold text-sm">
                {invoice.deliveredBy || "—"}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <p className="font-bold text-slate-700 dark:text-slate-200">
                گردش بازرگانی
              </p>
              <p className="mt-1 text-slate-500">
                تاریخ تحویل: {invoice.handedToCommerceAtLabel ?? "تحویل نشده"}
              </p>
              <p className="text-slate-500">
                تحویل‌گیرنده: {invoice.commerceReceiver ?? "—"}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <p className="font-bold text-slate-700 dark:text-slate-200">
                گردش حسابداری
              </p>
              <p className="mt-1 text-slate-500">
                تاریخ تحویل: {invoice.handedToAccountingAtLabel ?? "تحویل نشده"}
              </p>
              <p className="text-slate-500">
                تحویل‌گیرنده: {invoice.accountingReceiver ?? "—"}
              </p>
            </div>
          </div>

          {invoice.description && (
            <div>
              <p className="text-xs text-slate-500 mb-1">شرح خرید</p>
              <p className="text-sm whitespace-pre-line">{invoice.description}</p>
            </div>
          )}

          {invoice.managerNotes && (
            <div>
              <p className="text-xs text-slate-500 mb-1">توضیحات مدیر پروژه</p>
              <p className="text-sm whitespace-pre-line">{invoice.managerNotes}</p>
            </div>
          )}
        </Card>

        <FileAttachmentsCard
          entityType="INVOICE"
          entityId={invoice.id}
          attachments={attachments}
        />
      </div>

      {/* Handover & Status Transition Form */}
      <Card className="no-print p-5 space-y-3">
        <h2 className="text-base font-bold text-slate-900 dark:text-white">
          ثبت تحویل به بازرگانی / حسابداری و تغییر وضعیت
        </h2>
        <form action={trAction} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <input type="hidden" name="invoiceId" value={invoice.id} />
          <div className="space-y-1">
            <label className="text-xs font-medium">وضعیت جدید</label>
            <Select name="status" defaultValue={invoice.status}>
              {Object.entries(INVOICE_STATUS_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium">نام تحویل‌گیرنده</label>
            <Input name="receiverName" placeholder="مسئول بازرگانی یا حسابداری" />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium">تاریخ اقدام</label>
            <JalaliDatePicker name="handoverDate" defaultValue={todayJalali} />
          </div>
          <Button type="submit" disabled={trPending}>
            {trPending ? "در حال ثبت..." : "ثبت گردش فاکتور"}
          </Button>
          <div className="sm:col-span-4 space-y-1">
            <label className="text-xs font-medium">توضیحات</label>
            <Textarea name="notes" placeholder="توضیحات یا شماره رسید..." className="min-h-14" />
          </div>
        </form>
        {trState.error && (
          <p className="text-xs text-rose-600">{trState.error}</p>
        )}
        {trState.success && (
          <p className="text-xs text-emerald-600">{trState.success}</p>
        )}
      </Card>

      <div className="no-print space-y-2">
        <h2 className="text-base font-bold text-slate-900 dark:text-white">
          تاریخچه وضعیت و گردش فاکتور
        </h2>
        <ActivityFeed items={activities} />
      </div>

      <InvoiceFormModal
        open={editOpen}
        editing={invoice}
        onClose={() => setEditOpen(false)}
        projects={projects}
        todayJalali={todayJalali}
      />
    </div>
  );
}
