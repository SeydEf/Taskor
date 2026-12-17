"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  Calendar,
  Check,
  Copy,
  Edit2,
  ExternalLink,
  FolderKanban,
  History,
  MapPin,
  MoreVertical,
  Package,
  Plus,
  Printer,
  QrCode,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react";
import type { EquipmentStatus } from "@prisma/client";
import { EQUIPMENT_STATUS_LABELS } from "@/lib/labels";
import { toPersianDigits } from "@/lib/persian";
import { useLiveFilters } from "@/lib/use-live-filters";
import { cn } from "@/lib/utils";
import { archiveEquipmentAction } from "@/modules/equipment/actions";
import { EmptyState } from "@/components/shared/EmptyState";
import { ExportToolbar } from "@/components/shared/ExportToolbar";
import { Pagination } from "@/components/shared/Pagination";
import type { LookupOption } from "@/components/shared/TaskFormModal";
import { Badge, Button, Card, Input, Select } from "@/components/ui/primitives";
import { ResponsiveSheet } from "@/components/ui/ResponsiveSheet";
import { SearchableSelect } from "@/components/ui/SearchableSelect";
import {
  EquipmentFormModal,
  type EditableEquipment,
} from "./EquipmentFormModal";
import { QuickMovementSheet } from "./QuickMovementSheet";
import { QuickQrSheet, printEquipmentLabel } from "./QuickQrSheet";

export interface EquipmentListItem extends EditableEquipment {
  receivedAtLabel: string;
  projectLabel: string | null;
  taskTitle: string | null;
  movementsCount: number;
  qrSvg: string;
}

interface EquipmentWorkspaceProps {
  items: EquipmentListItem[];
  total: number;
  allCount: number;
  statusCounts: Record<EquipmentStatus, number>;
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

const STATUS_DOT_CLASS: Record<EquipmentStatus, string> = {
  REGISTERED: "bg-slate-400",
  PENDING_INSPECTION: "bg-amber-500",
  IN_REPAIR: "bg-blue-500",
  WAITING_PARTS: "bg-orange-500",
  READY_FOR_DELIVERY: "bg-emerald-500",
  DELIVERED: "bg-teal-500",
  RETURNED: "bg-purple-500",
  CANCELLED: "bg-rose-500",
};

const SORT_LABELS: Record<string, string> = {
  receivedAt: "تاریخ ورود",
  name: "نام تجهیز",
  status: "وضعیت",
  trackingCode: "کد رهگیری",
};

export function EquipmentWorkspace({
  items,
  total,
  allCount,
  statusCounts,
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

  const [selectedId, setSelectedId] = useState<string | null>(
    items[0]?.id ?? null
  );
  const [movementTarget, setMovementTarget] =
    useState<EquipmentListItem | null>(null);
  const [qrTarget, setQrTarget] = useState<EquipmentListItem | null>(null);
  const [actionTarget, setActionTarget] = useState<EquipmentListItem | null>(
    null
  );
  const [deleteTarget, setDeleteTarget] = useState<EquipmentListItem | null>(
    null
  );
  const [deleting, setDeleting] = useState(false);
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [exportSheetOpen, setExportSheetOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const liveFilters = useLiveFilters({
    basePath: "/equipment",
    initialFilters: filters,
    defaults: { status: "ALL", sortBy: "receivedAt", sortDir: "desc" },
  });

  useEffect(() => {
    if (items.length === 0) {
      setSelectedId(null);
      return;
    }
    if (!selectedId || !items.some((item) => item.id === selectedId)) {
      setSelectedId(items[0].id);
    }
  }, [items, selectedId]);

  const selectedItem =
    items.find((item) => item.id === selectedId) ?? items[0] ?? null;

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

  async function handleCopyTracking(id: string, code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedId(id);
      setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 1600);
    } catch {
      // Clipboard may be unavailable
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await archiveEquipmentAction(deleteTarget.id, false);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  const activeExtraFiltersCount =
    (liveFilters.values.category ? 1 : 0) +
    (liveFilters.values.projectId ? 1 : 0) +
    (liveFilters.values.sortBy !== "receivedAt" ||
    liveFilters.values.sortDir !== "desc"
      ? 1
      : 0);

  const selectedProjectLabel = liveFilters.values.projectId
    ? projects.find((p) => p.id === liveFilters.values.projectId)?.label ??
      "پروژه انتخاب‌شده"
    : null;

  return (
    <div className="space-y-4">
      {/* Compact Header */}
      <div className="no-print flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
              مدیریت تجهیزات و تعمیرات
            </h1>
            <Badge className="bg-slate-200/80 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              {toPersianDigits(total)} مورد
            </Badge>
          </div>
          <p className="hidden sm:block text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            ثبت ورود و خروج کالا، جست‌وجوی شماره سریال، گردش تعمیر و برچسب QR
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden md:flex items-center">
            <ExportToolbar
              entity="equipment"
              queryString={buildQueryString()}
            />
          </div>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="md:hidden h-10 w-10"
            onClick={() => setExportSheetOpen(true)}
            aria-label="خروجی و چاپ"
            title="خروجی و چاپ"
          >
            <Printer className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            className="h-10 px-3.5 sm:px-4"
            onClick={() => setModal({ open: true })}
          >
            <Plus className="h-4 w-4" />
            <span>ثبت تجهیز</span>
          </Button>
        </div>
      </div>

      {/* Horizontal Status Filter Strip */}
      <div className="no-print -mx-4 sm:mx-0">
        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto overscroll-x-contain px-4 pb-1 sm:px-0 lg:flex-wrap lg:overflow-visible lg:pb-0">
          <button
            type="button"
            onClick={() => liveFilters.setImmediate("status", "ALL")}
            className={cn(
              "inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap",
              liveFilters.values.status === "ALL"
                ? "border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-slate-900"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
            )}
          >
            <span>همه</span>
            <span
              className={cn(
                "rounded-full px-1.5 py-0.5 text-[10px] font-bold",
                liveFilters.values.status === "ALL"
                  ? "bg-white/20 text-white dark:bg-slate-900/15 dark:text-slate-900"
                  : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
              )}
            >
              {toPersianDigits(allCount)}
            </span>
          </button>

          {(
            Object.entries(EQUIPMENT_STATUS_LABELS) as [
              EquipmentStatus,
              { label: string; className: string },
            ][]
          ).map(([key, meta]) => {
            const active = liveFilters.values.status === key;
            const count = statusCounts[key] ?? 0;
            return (
              <button
                key={key}
                type="button"
                onClick={() => liveFilters.setImmediate("status", key)}
                className={cn(
                  "inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap",
                  active
                    ? "border-blue-600 bg-blue-600 text-white shadow-xs dark:border-blue-500 dark:bg-blue-500"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
                )}
              >
                <span
                  className={cn(
                    "h-2 w-2 rounded-full",
                    active ? "bg-white" : STATUS_DOT_CLASS[key]
                  )}
                />
                <span>{meta.label}</span>
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.5 text-[10px] font-bold",
                    active
                      ? "bg-white/20 text-white"
                      : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                  )}
                >
                  {toPersianDigits(count)}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Search & Filters */}
      <Card className="no-print p-2.5 sm:p-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            liveFilters.applyNow();
          }}
          className="space-y-2"
        >
          {/* Mobile Search + Filter Sheet Trigger */}
          <div className="flex items-center gap-2 lg:hidden">
            <div className="relative flex-1 min-w-0">
              <Search className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                name="q"
                enterKeyHint="search"
                value={liveFilters.values.q}
                onChange={(e) => liveFilters.setDebounced("q", e.target.value)}
                placeholder="جست‌وجوی نام، کد، سریال، محل..."
                className="ps-9 pe-9 h-11"
              />
              {liveFilters.values.q && (
                <button
                  type="button"
                  onClick={() => liveFilters.setImmediate("q", "")}
                  aria-label="پاک‌کردن جست‌وجو"
                  className="absolute end-2 top-1/2 -translate-y-1/2 inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <Button
              type="button"
              variant={activeExtraFiltersCount > 0 ? "primary" : "outline"}
              className="relative h-11 shrink-0 px-3"
              onClick={() => setFilterSheetOpen(true)}
            >
              <SlidersHorizontal className="h-4 w-4" />
              <span className="text-xs">فیلتر</span>
              {activeExtraFiltersCount > 0 && (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-white/25 px-1 text-[10px] font-bold">
                  {toPersianDigits(activeExtraFiltersCount)}
                </span>
              )}
            </Button>
          </div>

          {/* Mobile Active Extra Filter Chips */}
          {(liveFilters.values.category ||
            selectedProjectLabel ||
            liveFilters.values.sortBy !== "receivedAt" ||
            liveFilters.values.sortDir !== "desc") && (
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5 lg:hidden">
              {liveFilters.values.category && (
                <button
                  type="button"
                  onClick={() => liveFilters.setImmediate("category", "")}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <span>دسته: {liveFilters.values.category}</span>
                  <X className="h-3 w-3 text-slate-400" />
                </button>
              )}
              {selectedProjectLabel && (
                <button
                  type="button"
                  onClick={() => liveFilters.setImmediate("projectId", "")}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <span className="max-w-[160px] truncate">
                    پروژه: {selectedProjectLabel}
                  </span>
                  <X className="h-3 w-3 text-slate-400" />
                </button>
              )}
              {(liveFilters.values.sortBy !== "receivedAt" ||
                liveFilters.values.sortDir !== "desc") && (
                <span className="inline-flex items-center rounded-lg bg-blue-50 px-2.5 py-1 text-[11px] font-medium text-blue-700 dark:bg-blue-500/15 dark:text-blue-300">
                  مرتب‌سازی: {SORT_LABELS[liveFilters.values.sortBy] ?? "تاریخ"}{" "}
                  ({liveFilters.values.sortDir === "asc" ? "صعودی" : "نزولی"})
                </span>
              )}
              {liveFilters.hasActiveFilters && (
                <button
                  type="button"
                  onClick={liveFilters.clearFilters}
                  className="text-[11px] font-medium text-rose-600 hover:underline px-1.5 py-1 dark:text-rose-400"
                >
                  حذف همه
                </button>
              )}
            </div>
          )}

          {/* Desktop Sleek Filter Bar */}
          <div className="hidden lg:grid lg:grid-cols-12 gap-2 items-center">
            <div className="relative lg:col-span-4">
              <Search className="pointer-events-none absolute start-3 top-3 h-4 w-4 text-slate-400" />
              <Input
                name="q"
                value={liveFilters.values.q}
                onChange={(e) => liveFilters.setDebounced("q", e.target.value)}
                placeholder="جست‌وجوی نام، کد رهگیری، برند، مدل یا سریال..."
                className="ps-9 pe-9"
              />
              {liveFilters.values.q && (
                <button
                  type="button"
                  onClick={() => liveFilters.setImmediate("q", "")}
                  aria-label="پاک‌کردن جست‌وجو"
                  className="absolute end-2 top-2 inline-flex h-6 w-6 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="lg:col-span-2">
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
            </div>

            <div className="lg:col-span-3">
              <SearchableSelect
                name="projectId"
                options={projects}
                value={liveFilters.values.projectId}
                emptyLabel="همه پروژه‌ها"
                placeholder="جست‌وجوی پروژه..."
                onChange={(val) => liveFilters.setImmediate("projectId", val)}
              />
            </div>

            <div className="lg:col-span-3 flex items-center gap-2">
              <Select
                name="sortBy"
                value={liveFilters.values.sortBy}
                onChange={(e) =>
                  liveFilters.setImmediate("sortBy", e.target.value)
                }
                className="flex-1 text-xs"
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
                className="w-24 text-xs"
              >
                <option value="desc">نزولی</option>
                <option value="asc">صعودی</option>
              </Select>
              {liveFilters.hasActiveFilters && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={liveFilters.clearFilters}
                  title="پاک‌کردن فیلترها"
                  aria-label="پاک‌کردن فیلترها"
                >
                  <X className="h-4 w-4 text-rose-500" />
                </Button>
              )}
            </div>
          </div>
        </form>
      </Card>

      {items.length === 0 ? (
        <EmptyState
          title="تجهیزی یافت نشد"
          description="تجهیزات ورودی شرکت، کالاهای تعمیری و قطعات پروژه‌ها را اینجا ثبت و پیگیری کنید."
          action={
            <div className="flex flex-wrap items-center justify-center gap-2">
              {liveFilters.hasActiveFilters && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={liveFilters.clearFilters}
                >
                  پاک‌کردن فیلترها
                </Button>
              )}
              <Button type="button" onClick={() => setModal({ open: true })}>
                <Plus className="h-4 w-4" />
                <span>ثبت تجهیز</span>
              </Button>
            </div>
          }
        />
      ) : (
        <>
          {/* Print Header & Table */}
          <div className="hidden print:block border-b pb-2 mb-3">
            <h2 className="text-base font-bold">
              گزارش تجهیزات و تعمیرات ({toPersianDigits(total)} مورد)
            </h2>
          </div>

          <Card className="hidden print:block overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead className="border-b border-slate-200 bg-slate-50/70 text-xs text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">کد رهگیری</th>
                  <th className="px-4 py-3 font-medium">نام تجهیز</th>
                  <th className="px-4 py-3 font-medium">برند / سریال</th>
                  <th className="px-4 py-3 font-medium">تعداد</th>
                  <th className="px-4 py-3 font-medium">وضعیت</th>
                  <th className="px-4 py-3 font-medium">محل نگهداری</th>
                  <th className="px-4 py-3 font-medium">تاریخ ورود</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((eq) => {
                  const st = EQUIPMENT_STATUS_LABELS[eq.status];
                  return (
                    <tr key={eq.id}>
                      <td className="px-4 py-3 font-mono text-xs" dir="ltr">
                        {eq.trackingCode}
                      </td>
                      <td className="px-4 py-3 font-semibold">{eq.name}</td>
                      <td className="px-4 py-3 text-xs">
                        {[eq.brand, eq.model].filter(Boolean).join(" ") || "—"}
                        {eq.serialNumber ? ` (SN: ${eq.serialNumber})` : ""}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {toPersianDigits(eq.quantity)}
                      </td>
                      <td className="px-4 py-3 text-xs">{st.label}</td>
                      <td className="px-4 py-3 text-xs">
                        {eq.storageLocation ?? "—"}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {eq.receivedAtLabel}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>

          {/* Desktop Two-Panel Master-Detail Workspace */}
          <div className="no-print hidden lg:grid lg:grid-cols-12 gap-5 items-start">
            {/* Master List */}
            <div className="lg:col-span-7 xl:col-span-8 space-y-2.5">
              {items.map((eq) => {
                const st = EQUIPMENT_STATUS_LABELS[eq.status];
                const isSelected = selectedItem?.id === eq.id;
                const brandModel = [eq.brand, eq.model]
                  .filter(Boolean)
                  .join(" • ");

                return (
                  <div
                    key={eq.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedId(eq.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelectedId(eq.id);
                      }
                    }}
                    className={cn(
                      "rounded-2xl border bg-white p-4 text-right transition-all cursor-pointer dark:bg-slate-900",
                      isSelected
                        ? "border-blue-500 ring-2 ring-blue-500/15 shadow-sm dark:border-blue-400"
                        : "border-slate-200/80 hover:border-slate-300 hover:bg-slate-50/40 dark:border-slate-800 dark:hover:border-slate-700"
                    )}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className="rounded-lg bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                            dir="ltr"
                          >
                            {eq.trackingCode}
                          </span>
                          <Link
                            href={`/equipment/${eq.id}`}
                            onClick={(e) => e.stopPropagation()}
                            className="font-bold text-slate-900 hover:text-blue-600 dark:text-white dark:hover:text-blue-400 truncate"
                          >
                            {eq.name}
                          </Link>
                          {eq.quantity > 1 && (
                            <Badge className="bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 text-[11px]">
                              {toPersianDigits(eq.quantity)} عدد
                            </Badge>
                          )}
                        </div>

                        {(brandModel || eq.serialNumber) && (
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                            {brandModel && <span>{brandModel}</span>}
                            {eq.serialNumber && (
                              <span className="font-mono text-[11px]" dir="ltr">
                                SN: {eq.serialNumber}
                              </span>
                            )}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400 pt-0.5">
                          {eq.storageLocation && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5 text-slate-400" />
                              <span>{eq.storageLocation}</span>
                            </span>
                          )}
                          {eq.projectLabel && (
                            <span className="inline-flex items-center gap-1">
                              <FolderKanban className="h-3.5 w-3.5 text-slate-400" />
                              <span className="truncate max-w-[200px]">
                                {eq.projectLabel}
                              </span>
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3.5 w-3.5 text-slate-400" />
                            <span>{eq.receivedAtLabel}</span>
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <History className="h-3.5 w-3.5 text-slate-400" />
                            <span>{toPersianDigits(eq.movementsCount)} گردش</span>
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-2 shrink-0">
                        <Badge className={st.className}>{st.label}</Badge>
                        <div
                          className="flex items-center gap-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => setMovementTarget(eq)}
                            title="تغییر وضعیت و ثبت گردش"
                            aria-label="تغییر وضعیت و ثبت گردش"
                          >
                            <ArrowLeftRight className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                          </Button>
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
                            aria-label="ویرایش تجهیز"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Side Inspector Panel */}
            {selectedItem && (
              <Card className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-20 p-5 text-right space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyTracking(
                            selectedItem.id,
                            selectedItem.trackingCode
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200"
                        dir="ltr"
                        title="کپی کد رهگیری"
                      >
                        <span>{selectedItem.trackingCode}</span>
                        {copiedId === selectedItem.id ? (
                          <Check className="h-3 w-3 text-emerald-600" />
                        ) : (
                          <Copy className="h-3 w-3 text-slate-400" />
                        )}
                      </button>
                      <Badge
                        className={
                          EQUIPMENT_STATUS_LABELS[selectedItem.status].className
                        }
                      >
                        {EQUIPMENT_STATUS_LABELS[selectedItem.status].label}
                      </Badge>
                    </div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      {selectedItem.name}
                    </h2>
                    {(selectedItem.brand ||
                      selectedItem.model ||
                      selectedItem.serialNumber) && (
                      <p className="text-xs text-slate-500">
                        {[
                          selectedItem.brand,
                          selectedItem.model,
                          selectedItem.serialNumber
                            ? `SN: ${selectedItem.serialNumber}`
                            : null,
                        ]
                          .filter(Boolean)
                          .join(" • ")}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setQrTarget(selectedItem)}
                    className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5 hover:border-blue-400 transition-colors [&>svg]:block [&>svg]:h-full [&>svg]:w-full"
                    title="بزرگ‌نمایی و چاپ QR"
                    dangerouslySetInnerHTML={{ __html: selectedItem.qrSvg }}
                  />
                </div>

                {/* Quick Primary Action */}
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    onClick={() => setMovementTarget(selectedItem)}
                  >
                    <ArrowLeftRight className="h-4 w-4" />
                    <span>تغییر وضعیت / گردش</span>
                  </Button>
                  <Link
                    href={`/equipment/${selectedItem.id}`}
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-900 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                  >
                    <ExternalLink className="h-4 w-4" />
                    <span>پرونده کامل</span>
                  </Link>
                </div>

                {/* Specs Grid */}
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/50">
                    <p className="text-slate-400">محل نگهداری</p>
                    <p className="mt-0.5 font-semibold text-slate-800 dark:text-slate-200 truncate">
                      {selectedItem.storageLocation || "—"}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/50">
                    <p className="text-slate-400">تعداد / گردش</p>
                    <p className="mt-0.5 font-semibold text-slate-800 dark:text-slate-200">
                      {toPersianDigits(selectedItem.quantity)} عدد •{" "}
                      {toPersianDigits(selectedItem.movementsCount)} گردش
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/50">
                    <p className="text-slate-400">تاریخ ورود</p>
                    <p className="mt-0.5 font-semibold text-slate-800 dark:text-slate-200">
                      {selectedItem.receivedAtLabel}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/50">
                    <p className="text-slate-400">تحویل‌دهنده</p>
                    <p className="mt-0.5 font-semibold text-slate-800 dark:text-slate-200 truncate">
                      {selectedItem.deliveredBy || "—"}
                    </p>
                  </div>
                </div>

                {(selectedItem.projectLabel || selectedItem.category) && (
                  <div className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                    {selectedItem.category && (
                      <p>
                        <span className="text-slate-400">دسته‌بندی: </span>
                        {selectedItem.category}
                      </p>
                    )}
                    {selectedItem.projectLabel && (
                      <p>
                        <span className="text-slate-400">پروژه: </span>
                        {selectedItem.projectLabel}
                      </p>
                    )}
                  </div>
                )}

                {selectedItem.faultDescription && (
                  <div className="rounded-xl border border-amber-200/70 bg-amber-50/70 p-3 text-xs text-amber-950 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-200">
                    <p className="font-semibold mb-1">شرح خرابی / توضیحات</p>
                    <p className="leading-5 whitespace-pre-line line-clamp-4">
                      {selectedItem.faultDescription}
                    </p>
                  </div>
                )}

                {/* Secondary Actions */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => printEquipmentLabel(selectedItem)}
                    >
                      <Printer className="h-3.5 w-3.5" />
                      <span>چاپ برچسب</span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setModal({ open: true, duplicating: selectedItem })
                      }
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>داپلیکیت</span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setModal({ open: true, editing: selectedItem })
                      }
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                      <span>ویرایش</span>
                    </Button>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
                    onClick={() => setDeleteTarget(selectedItem)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>حذف</span>
                  </Button>
                </div>
              </Card>
            )}
          </div>

          {/* Mobile Operational Cards */}
          <div className="no-print lg:hidden space-y-3">
            {items.map((eq) => {
              const st = EQUIPMENT_STATUS_LABELS[eq.status];
              const brandModel = [eq.brand, eq.model]
                .filter(Boolean)
                .join(" • ");
              const copied = copiedId === eq.id;

              return (
                <Card key={eq.id} className="p-3.5 space-y-2.5">
                  {/* Top Row: Tracking Code + Quantity + Status */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyTracking(eq.id, eq.trackingCode)
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 font-mono text-[11px] font-semibold text-slate-700 active:scale-95 dark:bg-slate-800 dark:text-slate-200"
                        dir="ltr"
                      >
                        <span>{eq.trackingCode}</span>
                        {copied ? (
                          <Check className="h-3 w-3 text-emerald-600" />
                        ) : (
                          <Copy className="h-3 w-3 text-slate-400" />
                        )}
                      </button>
                      {eq.quantity > 1 && (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          <Package className="h-3 w-3" />
                          {toPersianDigits(eq.quantity)}
                        </span>
                      )}
                    </div>
                    <Badge className={cn("shrink-0", st.className)}>
                      {st.label}
                    </Badge>
                  </div>

                  {/* Title & Brand/Model/Serial */}
                  <div className="space-y-1">
                    <Link
                      href={`/equipment/${eq.id}`}
                      className="block text-[15px] font-bold leading-snug text-slate-900 dark:text-white"
                    >
                      {eq.name}
                    </Link>
                    {(brandModel || eq.serialNumber) && (
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {brandModel && <span>{brandModel}</span>}
                        {eq.serialNumber && (
                          <span className="font-mono text-[11px]" dir="ltr">
                            SN: {eq.serialNumber}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Compact Metadata Chips */}
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                    {eq.storageLocation && (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-slate-50 px-2 py-1 dark:bg-slate-800/70">
                        <MapPin className="h-3 w-3 text-slate-400" />
                        <span>{eq.storageLocation}</span>
                      </span>
                    )}
                    {eq.projectLabel && (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-slate-50 px-2 py-1 dark:bg-slate-800/70">
                        <FolderKanban className="h-3 w-3 text-slate-400" />
                        <span className="max-w-[165px] truncate">
                          {eq.projectLabel}
                        </span>
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 rounded-lg bg-slate-50 px-2 py-1 dark:bg-slate-800/70">
                      <Calendar className="h-3 w-3 text-slate-400" />
                      <span>{eq.receivedAtLabel}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-lg bg-slate-50 px-2 py-1 dark:bg-slate-800/70">
                      <History className="h-3 w-3 text-slate-400" />
                      <span>{toPersianDigits(eq.movementsCount)} گردش</span>
                    </span>
                  </div>

                  {/* Fault Preview */}
                  {eq.faultDescription && (
                    <p className="rounded-xl bg-amber-50/70 px-2.5 py-1.5 text-xs leading-5 text-amber-950 line-clamp-2 dark:bg-amber-500/10 dark:text-amber-200">
                      {eq.faultDescription}
                    </p>
                  )}

                  {/* Touch Action Bar */}
                  <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <Button
                      type="button"
                      variant="secondary"
                      className="h-10 flex-1 bg-blue-50 text-blue-700 hover:bg-blue-100 dark:bg-blue-500/15 dark:text-blue-300 text-xs"
                      onClick={() => setMovementTarget(eq)}
                    >
                      <ArrowLeftRight className="h-3.5 w-3.5" />
                      <span>وضعیت / گردش</span>
                    </Button>
                    <Link
                      href={`/equipment/${eq.id}`}
                      className="inline-flex h-10 items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>پرونده</span>
                    </Link>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-10 w-10 shrink-0"
                      onClick={() => setActionTarget(eq)}
                      aria-label="عملیات بیشتر"
                    >
                      <MoreVertical className="h-4 w-4" />
                    </Button>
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

      {/* Mobile Filter & Sort Bottom Sheet */}
      <ResponsiveSheet
        open={filterSheetOpen}
        onClose={() => setFilterSheetOpen(false)}
        title="فیلتر و مرتب‌سازی تجهیزات"
        maxWidthClass="sm:max-w-md"
        footer={
          <div className="flex items-center gap-2">
            {liveFilters.hasActiveFilters && (
              <Button
                type="button"
                variant="outline"
                className="h-11 flex-1 text-rose-600 dark:text-rose-400"
                onClick={() => {
                  liveFilters.clearFilters();
                  setFilterSheetOpen(false);
                }}
              >
                پاک‌کردن همه
              </Button>
            )}
            <Button
              type="button"
              className="h-11 flex-[2]"
              onClick={() => setFilterSheetOpen(false)}
            >
              تایید و مشاهده ({toPersianDigits(total)})
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              دسته‌بندی
            </label>
            <Select
              value={liveFilters.values.category}
              onChange={(e) =>
                liveFilters.setImmediate("category", e.target.value)
              }
              className="h-11"
            >
              <option value="">همه دسته‌بندی‌ها</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              پروژه مرتبط
            </label>
            <SearchableSelect
              options={projects}
              value={liveFilters.values.projectId}
              emptyLabel="همه پروژه‌ها"
              placeholder="جست‌وجوی پروژه..."
              onChange={(val) => liveFilters.setImmediate("projectId", val)}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              مرتب‌سازی بر اساس
            </label>
            <div className="grid grid-cols-2 gap-2">
              {Object.entries(SORT_LABELS).map(([k, label]) => {
                const active = liveFilters.values.sortBy === k;
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => liveFilters.setImmediate("sortBy", k)}
                    className={cn(
                      "min-h-10 rounded-xl border px-3 py-2 text-xs font-medium transition-colors",
                      active
                        ? "border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-400 dark:bg-blue-500/15 dark:text-blue-200"
                        : "border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
                    )}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              ترتیب نمایش
            </label>
            <div className="grid grid-cols-2 gap-2">
              {[
                { key: "desc", label: "جدیدترین / نزولی" },
                { key: "asc", label: "قدیمی‌ترین / صعودی" },
              ].map((opt) => {
                const active = liveFilters.values.sortDir === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => liveFilters.setImmediate("sortDir", opt.key)}
                    className={cn(
                      "min-h-10 rounded-xl border px-3 py-2 text-xs font-medium transition-colors",
                      active
                        ? "border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-slate-900"
                        : "border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
                    )}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </ResponsiveSheet>

      {/* Mobile Export & Print Sheet */}
      <ResponsiveSheet
        open={exportSheetOpen}
        onClose={() => setExportSheetOpen(false)}
        title="خروجی و چاپ فهرست"
        maxWidthClass="sm:max-w-sm"
      >
        <div className="space-y-3">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            قالب خروجی یا چاپ فهرست فعلی را انتخاب کنید:
          </p>
          <ExportToolbar
            entity="equipment"
            queryString={buildQueryString()}
          />
        </div>
      </ResponsiveSheet>

      {/* Mobile Card Overflow Action Sheet */}
      <ResponsiveSheet
        open={Boolean(actionTarget)}
        onClose={() => setActionTarget(null)}
        title={actionTarget?.name ?? ""}
        subtitle={
          actionTarget && (
            <span className="font-mono text-xs" dir="ltr">
              {actionTarget.trackingCode}
            </span>
          )
        }
        maxWidthClass="sm:max-w-sm"
      >
        {actionTarget && (
          <div className="space-y-1.5">
            <Link
              href={`/equipment/${actionTarget.id}`}
              onClick={() => setActionTarget(null)}
              className="flex min-h-12 items-center gap-3 rounded-xl px-3 text-sm font-medium text-slate-800 hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              <ExternalLink className="h-4 w-4 text-blue-600" />
              <span>مشاهده پرونده کامل و سوابق</span>
            </Link>

            <button
              type="button"
              onClick={() => {
                const t = actionTarget;
                setActionTarget(null);
                setMovementTarget(t);
              }}
              className="flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-slate-800 hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              <ArrowLeftRight className="h-4 w-4 text-slate-500" />
              <span>تغییر وضعیت و ثبت گردش</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const t = actionTarget;
                setActionTarget(null);
                setQrTarget(t);
              }}
              className="flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-slate-800 hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              <QrCode className="h-4 w-4 text-slate-500" />
              <span>نمایش و چاپ برچسب QR</span>
            </button>

            <button
              type="button"
              onClick={() => {
                handleCopyTracking(actionTarget.id, actionTarget.trackingCode);
                setActionTarget(null);
              }}
              className="flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-slate-800 hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              <Copy className="h-4 w-4 text-slate-500" />
              <span>کپی کد رهگیری</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const t = actionTarget;
                setActionTarget(null);
                setModal({ open: true, duplicating: t });
              }}
              className="flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-slate-800 hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              <Copy className="h-4 w-4 text-slate-500" />
              <span>داپلیکیت و ثبت مشابه</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const t = actionTarget;
                setActionTarget(null);
                setModal({ open: true, editing: t });
              }}
              className="flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-slate-800 hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              <Edit2 className="h-4 w-4 text-slate-500" />
              <span>ویرایش اطلاعات تجهیز</span>
            </button>

            <div className="pt-1 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  const t = actionTarget;
                  setActionTarget(null);
                  setDeleteTarget(t);
                }}
                className="flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
              >
                <Trash2 className="h-4 w-4" />
                <span>حذف تجهیز</span>
              </button>
            </div>
          </div>
        )}
      </ResponsiveSheet>

      {/* Delete Confirmation Sheet */}
      <ResponsiveSheet
        open={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        title={
          <span className="inline-flex items-center gap-2 text-rose-600 dark:text-rose-400">
            <AlertTriangle className="h-4 w-4" />
            <span>حذف تجهیز</span>
          </span>
        }
        maxWidthClass="sm:max-w-sm"
        footer={
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              className="h-11 flex-1"
              disabled={deleting}
              onClick={() => setDeleteTarget(null)}
            >
              انصراف
            </Button>
            <Button
              type="button"
              variant="danger"
              className="h-11 flex-1"
              disabled={deleting}
              onClick={handleConfirmDelete}
            >
              {deleting ? "در حال حذف..." : "حذف شود"}
            </Button>
          </div>
        }
      >
        {deleteTarget && (
          <p className="text-sm leading-6 text-slate-600 dark:text-slate-300">
            آیا از حذف تجهیز «{deleteTarget.name}» ({deleteTarget.trackingCode})
            مطمئن هستید؟ این مورد به سطل زباله منتقل می‌شود.
          </p>
        )}
      </ResponsiveSheet>

      {/* Quick Movement Sheet */}
      <QuickMovementSheet
        equipment={movementTarget}
        onClose={() => setMovementTarget(null)}
      />

      {/* Quick QR Sheet */}
      <QuickQrSheet
        equipment={qrTarget}
        onClose={() => setQrTarget(null)}
      />

      {/* Create / Edit / Duplicate Form Sheet */}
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
