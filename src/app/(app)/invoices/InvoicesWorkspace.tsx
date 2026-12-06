"use client";

import Link from "next/link";
import { useState } from "react";
import { Edit2, Eye, Plus, Search, Trash2 } from "lucide-react";
import type { InvoiceStatus } from "@prisma/client";
import { INVOICE_STATUS_LABELS } from "@/lib/labels";
import { formatToman, toPersianDigits } from "@/lib/persian";
import { useLiveFilters } from "@/lib/use-live-filters";
import { archiveInvoiceAction } from "@/modules/invoices/actions";
import { JalaliDatePicker } from "@/components/jalali/JalaliDatePicker";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { EmptyState } from "@/components/shared/EmptyState";
import { ExportToolbar } from "@/components/shared/ExportToolbar";
import { Pagination } from "@/components/shared/Pagination";
import type { LookupOption } from "@/components/shared/TaskFormModal";
import { Badge, Button, Card, Input, Select } from "@/components/ui/primitives";
import { SearchableSelect } from "@/components/ui/SearchableSelect";
import {
  InvoiceFormModal,
  type EditableInvoice,
} from "./InvoiceFormModal";

export interface InvoiceListItem extends EditableInvoice {
  receivedAtLabel: string;
  projectLabel: string | null;
}

interface InvoicesWorkspaceProps {
  items: InvoiceListItem[];
  total: number;
  totalAmount: string;
  page: number;
  pageSize: number;
  projects: LookupOption[];
  todayJalali: string;
  filters: {
    q: string;
    status: InvoiceStatus | "ALL";
    vendor: string;
    deliveredBy: string;
    projectId: string;
    dateFrom: string;
    dateTo: string;
    minAmount: string;
    maxAmount: string;
    sortBy: string;
    sortDir: string;
  };
}

export function InvoicesWorkspace({
  items,
  total,
  totalAmount,
  page,
  pageSize,
  projects,
  todayJalali,
  filters,
}: InvoicesWorkspaceProps) {
  const [modal, setModal] = useState<{
    open: boolean;
    editing?: EditableInvoice;
  }>({ open: false });

  const liveFilters = useLiveFilters({
    basePath: "/invoices",
    initialFilters: filters,
    defaults: { status: "ALL", sortBy: "receivedAt", sortDir: "desc" },
  });

  function buildQueryString(nextPage?: number) {
    const params = new URLSearchParams();
    if (filters.q) params.set("q", filters.q);
    if (filters.status !== "ALL") params.set("status", filters.status);
    if (filters.vendor) params.set("vendor", filters.vendor);
    if (filters.deliveredBy) params.set("deliveredBy", filters.deliveredBy);
    if (filters.projectId) params.set("projectId", filters.projectId);
    if (filters.dateFrom) params.set("dateFrom", filters.dateFrom);
    if (filters.dateTo) params.set("dateTo", filters.dateTo);
    if (filters.minAmount) params.set("minAmount", filters.minAmount);
    if (filters.maxAmount) params.set("maxAmount", filters.maxAmount);
    if (filters.sortBy !== "receivedAt") params.set("sortBy", filters.sortBy);
    if (filters.sortDir !== "desc") params.set("sortDir", filters.sortDir);
    if (nextPage) params.set("page", String(nextPage));
    return params.toString();
  }

  return (
    <div className="space-y-5">
      <div className="no-print flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            مدیریت فاکتورها و اسناد خرید
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            ثبت مبالغ دقیق تومان، پیوست تصویر/PDF فاکتور و پیگیری تحویل به بازرگانی و حسابداری
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ExportToolbar entity="invoices" queryString={buildQueryString()} />
          <Button type="button" onClick={() => setModal({ open: true })}>
            <Plus className="h-4 w-4" />
            <span>ثبت فاکتور</span>
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card className="no-print p-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            liveFilters.applyNow();
          }}
          className="space-y-2"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute start-3 top-3 h-4 w-4 text-slate-400" />
              <Input
                name="q"
                value={liveFilters.values.q}
                onChange={(e) => liveFilters.setDebounced("q", e.target.value)}
                placeholder="شماره فاکتور، فروشنده، شرح..."
                className="ps-9"
              />
            </div>
            <Select
              name="status"
              value={liveFilters.values.status}
              onChange={(e) =>
                liveFilters.setImmediate(
                  "status",
                  e.target.value as InvoiceStatus | "ALL"
                )
              }
            >
              <option value="ALL">همه وضعیت‌ها</option>
              {Object.entries(INVOICE_STATUS_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </Select>
            <Input
              name="vendor"
              value={liveFilters.values.vendor}
              onChange={(e) =>
                liveFilters.setDebounced("vendor", e.target.value)
              }
              placeholder="فیلتر فروشنده..."
            />
            <Input
              name="deliveredBy"
              value={liveFilters.values.deliveredBy}
              onChange={(e) =>
                liveFilters.setDebounced("deliveredBy", e.target.value)
              }
              placeholder="فیلتر تحویل‌دهنده..."
            />
            <SearchableSelect
              name="projectId"
              options={projects}
              value={liveFilters.values.projectId}
              emptyLabel="همه پروژه‌ها"
              placeholder="جست‌وجوی پروژه..."
              onChange={(val) => liveFilters.setImmediate("projectId", val)}
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2">
            <JalaliDatePicker
              name="dateFrom"
              value={liveFilters.values.dateFrom}
              onChange={(v) => liveFilters.setImmediate("dateFrom", v)}
              placeholder="از تاریخ دریافت"
            />
            <JalaliDatePicker
              name="dateTo"
              value={liveFilters.values.dateTo}
              onChange={(v) => liveFilters.setImmediate("dateTo", v)}
              placeholder="تا تاریخ دریافت"
            />
            <Input
              name="minAmount"
              dir="ltr"
              className="text-left"
              value={liveFilters.values.minAmount}
              onChange={(e) =>
                liveFilters.setDebounced("minAmount", e.target.value)
              }
              placeholder="حداقل مبلغ"
            />
            <Input
              name="maxAmount"
              dir="ltr"
              className="text-left"
              value={liveFilters.values.maxAmount}
              onChange={(e) =>
                liveFilters.setDebounced("maxAmount", e.target.value)
              }
              placeholder="حداکثر مبلغ"
            />
            <Select
              name="sortBy"
              value={liveFilters.values.sortBy}
              onChange={(e) =>
                liveFilters.setImmediate("sortBy", e.target.value)
              }
            >
              <option value="receivedAt">مرتب‌سازی: تاریخ</option>
              <option value="amount">مبلغ</option>
              <option value="status">وضعیت</option>
              <option value="invoiceNumber">شماره فاکتور</option>
            </Select>
            <Select
              name="sortDir"
              value={liveFilters.values.sortDir}
              onChange={(e) =>
                liveFilters.setImmediate("sortDir", e.target.value)
              }
            >
              <option value="desc">نزولی</option>
              <option value="asc">صعودی</option>
            </Select>
          </div>

          {liveFilters.hasActiveFilters && (
            <div className="flex justify-end pt-0.5">
              <button
                type="button"
                onClick={liveFilters.clearFilters}
                className="text-xs text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 cursor-pointer"
              >
                پاک‌کردن فیلترها
              </button>
            </div>
          )}
        </form>
      </Card>

      {/* Summary Banner */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300 px-1">
        <span>تعداد نتایج: {toPersianDigits(total)} فاکتور</span>
        <span className="font-bold text-sm text-slate-900 dark:text-white">
          جمع مبلغ: {formatToman(BigInt(totalAmount))}
        </span>
      </div>

      {items.length === 0 ? (
        <EmptyState
          title="فاکتوری یافت نشد"
          description="فاکتورهای خرید تجهیزات و هزینه‌های پروژه را همراه با فایل اسکن‌شده ثبت کنید."
          action={
            <Button type="button" onClick={() => setModal({ open: true })}>
              <Plus className="h-4 w-4" />
              <span>ثبت اولین فاکتور</span>
            </Button>
          }
        />
      ) : (
        <>
          <Card className="hidden md:block print:block overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead className="border-b border-slate-200 bg-slate-50/70 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900/60">
                <tr>
                  <th className="px-4 py-3 font-medium">شماره</th>
                  <th className="px-4 py-3 font-medium">فروشنده</th>
                  <th className="px-4 py-3 font-medium">مبلغ</th>
                  <th className="px-4 py-3 font-medium">وضعیت</th>
                  <th className="px-4 py-3 font-medium">دریافت</th>
                  <th className="px-4 py-3 font-medium">پروژه</th>
                  <th className="no-print px-4 py-3 font-medium">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {items.map((inv) => {
                  const st = INVOICE_STATUS_LABELS[inv.status];
                  return (
                    <tr
                      key={inv.id}
                      className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-4 py-3 font-mono text-xs" dir="ltr">
                        <Link
                          href={`/invoices/${inv.id}`}
                          className="text-blue-600 hover:underline dark:text-blue-400"
                        >
                          {toPersianDigits(inv.invoiceNumber)}
                        </Link>
                      </td>
                      <td className="px-4 py-3">
                        <Link
                          href={`/invoices/${inv.id}`}
                          className="font-semibold text-slate-900 hover:text-blue-600 dark:text-white"
                        >
                          {inv.vendor}
                        </Link>
                        {inv.deliveredBy && (
                          <p className="text-[11px] text-slate-500">
                            تحویل‌دهنده: {inv.deliveredBy}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                        {formatToman(BigInt(inv.amount))}
                      </td>
                      <td className="px-4 py-3">
                        <Badge className={st.className}>{st.label}</Badge>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {inv.receivedAtLabel}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {inv.projectLabel ?? "—"}
                      </td>
                      <td className="no-print px-4 py-3">
                        <div className="flex items-center gap-1">
                          <Link
                            href={`/invoices/${inv.id}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                            title="جزئیات و گردش"
                          >
                            <Eye className="h-4 w-4" />
                          </Link>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() =>
                              setModal({ open: true, editing: inv })
                            }
                            title="ویرایش"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </Button>
                          <ConfirmDialog
                            triggerIcon={<Trash2 className="h-3.5 w-3.5 text-rose-500" />}
                            triggerAriaLabel="حذف فاکتور"
                            triggerVariant="ghost"
                            triggerSize="icon"
                            triggerClassName="h-8 w-8"
                            title="حذف فاکتور"
                            description={`آیا از حذف فاکتور شماره «${inv.invoiceNumber}» مطمئن هستید؟`}
                            confirmLabel="حذف شود"
                            onConfirm={() => archiveInvoiceAction(inv.id, false)}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>

          {/* Mobile Cards */}
          <div className="no-print md:hidden space-y-3">
            {items.map((inv) => {
              const st = INVOICE_STATUS_LABELS[inv.status];
              return (
                <Card key={inv.id} className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-xs text-slate-400">
                        شماره {toPersianDigits(inv.invoiceNumber)}
                      </span>
                      <Link
                        href={`/invoices/${inv.id}`}
                        className="block font-bold text-slate-900 dark:text-white"
                      >
                        {inv.vendor}
                      </Link>
                      <p className="text-sm font-semibold text-blue-600 dark:text-blue-400">
                        {formatToman(BigInt(inv.amount))}
                      </p>
                    </div>
                    <Badge className={st.className}>{st.label}</Badge>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                    <Link
                      href={`/invoices/${inv.id}`}
                      className="text-blue-600 font-medium"
                    >
                      پرونده و تحویل
                    </Link>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setModal({ open: true, editing: inv })}
                      >
                        ویرایش
                      </Button>
                      <ConfirmDialog
                        triggerLabel="حذف"
                        triggerVariant="ghost"
                        title="حذف فاکتور"
                        description={`آیا از حذف فاکتور «${inv.invoiceNumber}» مطمئن هستید؟`}
                        confirmLabel="حذف شود"
                        onConfirm={() => archiveInvoiceAction(inv.id, false)}
                      />
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>

          <div className="no-print">
            <Pagination
              page={page}
              pageSize={pageSize}
              total={total}
              buildHref={(p) => `/invoices?${buildQueryString(p)}`}
            />
          </div>
        </>
      )}

      <InvoiceFormModal
        open={modal.open}
        editing={modal.editing}
        onClose={() => setModal({ open: false })}
        projects={projects}
        todayJalali={todayJalali}
      />
    </div>
  );
}
