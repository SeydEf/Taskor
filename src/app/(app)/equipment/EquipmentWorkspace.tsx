"use client";

import Link from "next/link";
import { useState } from "react";
import { Copy, Edit2, Eye, Plus, QrCode, Search, Trash2 } from "lucide-react";
import type { EquipmentStatus } from "@prisma/client";
import { EQUIPMENT_STATUS_LABELS } from "@/lib/labels";
import { toPersianDigits } from "@/lib/persian";
import { useLiveFilters } from "@/lib/use-live-filters";
import { archiveEquipmentAction } from "@/modules/equipment/actions";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { EmptyState } from "@/components/shared/EmptyState";
import { ExportToolbar } from "@/components/shared/ExportToolbar";
import { Pagination } from "@/components/shared/Pagination";
import type { LookupOption } from "@/components/shared/TaskFormModal";
import { Badge, Button, Card, Input, Select } from "@/components/ui/primitives";
import { SearchableSelect } from "@/components/ui/SearchableSelect";
import {
  EquipmentFormModal,
  type EditableEquipment,
} from "./EquipmentFormModal";

export interface EquipmentListItem extends EditableEquipment {
  receivedAtLabel: string;
  projectLabel: string | null;
  movementsCount: number;
}

interface EquipmentWorkspaceProps {
  items: EquipmentListItem[];
  total: number;
  page: number;
  pageSize: number;
  projects: LookupOption[];
  tasks: LookupOption[];
  categories: string[];
  todayJalali: string;
  filters: {
    q: string;
    status: EquipmentStatus | "ALL";
    category: string;
    projectId: string;
    sortBy: string;
    sortDir: string;
  };
}

export function EquipmentWorkspace({
  items,
  total,
  page,
  pageSize,
  projects,
  tasks,
  categories,
  todayJalali,
  filters,
}: EquipmentWorkspaceProps) {
  const [modal, setModal] = useState<{
    open: boolean;
    editing?: EditableEquipment;
    duplicating?: EditableEquipment;
  }>({ open: false });

  const liveFilters = useLiveFilters({
    basePath: "/equipment",
    initialFilters: filters,
    defaults: { status: "ALL", sortBy: "receivedAt", sortDir: "desc" },
  });

  function buildQueryString(nextPage?: number) {
    const params = new URLSearchParams();
    if (filters.q) params.set("q", filters.q);
    if (filters.status !== "ALL") params.set("status", filters.status);
    if (filters.category) params.set("category", filters.category);
    if (filters.projectId) params.set("projectId", filters.projectId);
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
            مدیریت تجهیزات و تعمیرات
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            ثبت ورود و خروج کالا، جست‌وجوی شماره سریال، گردش تعمیر و برچسب QR
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ExportToolbar
            entity="equipment"
            queryString={buildQueryString()}
          />
          <Button type="button" onClick={() => setModal({ open: true })}>
            <Plus className="h-4 w-4" />
            <span>ثبت تجهیز</span>
          </Button>
        </div>
      </div>

      {/* Search & Filters */}
      <Card className="no-print p-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            liveFilters.applyNow();
          }}
          className="space-y-2"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
            <div className="relative lg:col-span-2">
              <Search className="pointer-events-none absolute start-3 top-3 h-4 w-4 text-slate-400" />
              <Input
                name="q"
                value={liveFilters.values.q}
                onChange={(e) => liveFilters.setDebounced("q", e.target.value)}
                placeholder="جست‌وجوی نام، کد رهگیری، برند، مدل یا شماره سریال..."
                className="ps-9"
              />
            </div>
            <Select
              name="status"
              value={liveFilters.values.status}
              onChange={(e) =>
                liveFilters.setImmediate(
                  "status",
                  e.target.value as EquipmentStatus | "ALL"
                )
              }
            >
              <option value="ALL">همه وضعیت‌ها</option>
              {Object.entries(EQUIPMENT_STATUS_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </Select>
            <Select
              name="category"
              value={liveFilters.values.category}
              onChange={(e) =>
                liveFilters.setImmediate("category", e.target.value)
              }
            >
              <option value="">همه دسته‌بندی‌ها</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
            <SearchableSelect
              name="projectId"
              options={projects}
              value={liveFilters.values.projectId}
              emptyLabel="همه پروژه‌ها"
              placeholder="جست‌وجوی پروژه..."
              onChange={(val) => liveFilters.setImmediate("projectId", val)}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-500">مرتب‌سازی:</span>
              <Select
                name="sortBy"
                value={liveFilters.values.sortBy}
                onChange={(e) =>
                  liveFilters.setImmediate("sortBy", e.target.value)
                }
                className="w-36 h-8 text-xs"
              >
                <option value="receivedAt">تاریخ ورود</option>
                <option value="name">نام تجهیز</option>
                <option value="status">وضعیت</option>
                <option value="trackingCode">کد رهگیری</option>
              </Select>
              <Select
                name="sortDir"
                value={liveFilters.values.sortDir}
                onChange={(e) =>
                  liveFilters.setImmediate("sortDir", e.target.value)
                }
                className="w-28 h-8 text-xs"
              >
                <option value="desc">نزولی</option>
                <option value="asc">صعودی</option>
              </Select>
            </div>
            {liveFilters.hasActiveFilters && (
              <button
                type="button"
                onClick={liveFilters.clearFilters}
                className="text-xs text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 cursor-pointer"
              >
                پاک‌کردن فیلترها
              </button>
            )}
          </div>
        </form>
      </Card>

      {items.length === 0 ? (
        <EmptyState
          title="تجهیزی یافت نشد"
          description="تجهیزات ورودی شرکت، کالاهای تعمیری و قطعات پروژه‌ها را اینجا ثبت و پیگیری کنید."
          action={
            <Button type="button" onClick={() => setModal({ open: true })}>
              <Plus className="h-4 w-4" />
              <span>ثبت اولین تجهیز</span>
            </Button>
          }
        />
      ) : (
        <>
          <div className="hidden print:block border-b pb-2 mb-3">
            <h2 className="text-base font-bold">گزارش تجهیزات و تعمیرات ({toPersianDigits(total)} مورد)</h2>
          </div>

          {/* Desktop & Print Table */}
          <Card className="hidden md:block print:block overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead className="border-b border-slate-200 bg-slate-50/70 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900/60">
                <tr>
                  <th className="px-4 py-3 font-medium">کد رهگیری</th>
                  <th className="px-4 py-3 font-medium">نام تجهیز</th>
                  <th className="px-4 py-3 font-medium">برند / سریال</th>
                  <th className="px-4 py-3 font-medium">تعداد</th>
                  <th className="px-4 py-3 font-medium">وضعیت</th>
                  <th className="px-4 py-3 font-medium">محل نگهداری</th>
                  <th className="px-4 py-3 font-medium">تاریخ ورود</th>
                  <th className="no-print px-4 py-3 font-medium">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {items.map((eq) => {
                  const st = EQUIPMENT_STATUS_LABELS[eq.status];
                  return (
                    <tr
                      key={eq.id}
                      className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-4 py-3 font-mono text-xs" dir="ltr">
                        <Link
                          href={`/equipment/${eq.id}`}
                          className="text-blue-600 hover:underline dark:text-blue-400"
                        >
                          {eq.trackingCode}
                        </Link>
                      </td>
                      <td className="px-4 py-3">
                        <Link
                          href={`/equipment/${eq.id}`}
                          className="font-semibold text-slate-900 hover:text-blue-600 dark:text-white"
                        >
                          {eq.name}
                        </Link>
                        {eq.projectLabel && (
                          <p className="text-[11px] text-slate-500">
                            {eq.projectLabel}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                        <div>{[eq.brand, eq.model].filter(Boolean).join(" ") || "—"}</div>
                        {eq.serialNumber && (
                          <div className="font-mono text-[11px] text-slate-400" dir="ltr">
                            SN: {eq.serialNumber}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {toPersianDigits(eq.quantity)}
                      </td>
                      <td className="px-4 py-3">
                        <Badge className={st.className}>{st.label}</Badge>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {eq.storageLocation ?? "—"}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {eq.receivedAtLabel}
                      </td>
                      <td className="no-print px-4 py-3">
                        <div className="flex items-center gap-1">
                          <Link
                            href={`/equipment/${eq.id}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                            title="جزئیات و QR Code"
                          >
                            <QrCode className="h-4 w-4" />
                          </Link>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() =>
                              setModal({ open: true, duplicating: eq })
                            }
                            title="داپلیکیت"
                            aria-label="داپلیکیت تجهیز"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() =>
                              setModal({ open: true, editing: eq })
                            }
                            title="ویرایش"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </Button>
                          <ConfirmDialog
                            triggerIcon={<Trash2 className="h-3.5 w-3.5 text-rose-500" />}
                            triggerAriaLabel="حذف تجهیز"
                            triggerVariant="ghost"
                            triggerSize="icon"
                            triggerClassName="h-8 w-8"
                            title="حذف تجهیز"
                            description={`آیا از حذف تجهیز «${eq.name}» (${eq.trackingCode}) مطمئن هستید؟`}
                            confirmLabel="حذف شود"
                            onConfirm={() => archiveEquipmentAction(eq.id, false)}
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
            {items.map((eq) => {
              const st = EQUIPMENT_STATUS_LABELS[eq.status];
              return (
                <Card key={eq.id} className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono text-[11px] text-slate-400">
                        {eq.trackingCode}
                      </span>
                      <Link
                        href={`/equipment/${eq.id}`}
                        className="block font-bold text-slate-900 dark:text-white"
                      >
                        {eq.name}
                      </Link>
                      {eq.serialNumber && (
                        <p className="font-mono text-[11px] text-slate-500" dir="ltr">
                          SN: {eq.serialNumber}
                        </p>
                      )}
                    </div>
                    <Badge className={st.className}>{st.label}</Badge>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                    <Link
                      href={`/equipment/${eq.id}`}
                      className="inline-flex items-center gap-1 text-blue-600 font-medium"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>پرونده و QR</span>
                    </Link>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setModal({ open: true, duplicating: eq })}
                      >
                        داپلیکیت
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setModal({ open: true, editing: eq })}
                      >
                        ویرایش
                      </Button>
                      <ConfirmDialog
                        triggerLabel="حذف"
                        triggerVariant="ghost"
                        title="حذف تجهیز"
                        description={`آیا از حذف تجهیز «${eq.name}» مطمئن هستید؟`}
                        confirmLabel="حذف شود"
                        onConfirm={() => archiveEquipmentAction(eq.id, false)}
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
              buildHref={(p) => `/equipment?${buildQueryString(p)}`}
            />
          </div>
        </>
      )}

      <EquipmentFormModal
        open={modal.open}
        editing={modal.editing}
        duplicating={modal.duplicating}
        onClose={() => setModal({ open: false })}
        projects={projects}
        tasks={tasks}
        categories={categories}
        todayJalali={todayJalali}
      />
    </div>
  );
}
