"use client";

import Link from "next/link";
import { useState } from "react";
import { Edit2, Eye, Plus, Search, Trash2 } from "lucide-react";
import type { Priority, ProjectStatus } from "@prisma/client";
import { PRIORITY_LABELS, PROJECT_STATUS_LABELS } from "@/lib/labels";
import { toPersianDigits } from "@/lib/persian";
import { useLiveFilters } from "@/lib/use-live-filters";
import { archiveProjectAction } from "@/modules/projects/actions";
import {
  Badge,
  Button,
  Card,
  Input,
  Select,
} from "@/components/ui/primitives";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { EmptyState } from "@/components/shared/EmptyState";
import { Pagination } from "@/components/shared/Pagination";
import {
  ProjectFormModal,
  type EditableProject,
} from "./ProjectFormModal";

export interface ProjectListItem extends EditableProject {
  expectedEndDateLabel: string | null;
  counts: {
    tasks: number;
    scheduleEvents: number;
    equipment: number;
    invoices: number;
  };
}

interface ProjectsWorkspaceProps {
  items: ProjectListItem[];
  total: number;
  page: number;
  pageSize: number;
  search: string;
  statusFilter: ProjectStatus | "ALL";
  priorityFilter: Priority | "ALL";
}

export function ProjectsWorkspace({
  items,
  total,
  page,
  pageSize,
  search,
  statusFilter,
  priorityFilter,
}: ProjectsWorkspaceProps) {
  const [modalState, setModalState] = useState<{
    open: boolean;
    editing?: EditableProject;
  }>({ open: false });

  const liveFilters = useLiveFilters({
    basePath: "/projects",
    initialFilters: {
      q: search,
      status: statusFilter,
      priority: priorityFilter,
    },
    defaults: { status: "ALL", priority: "ALL" },
  });

  function buildPageHref(nextPage: number) {
    const params = new URLSearchParams();
    if (search) params.set("q", search);
    if (statusFilter !== "ALL") params.set("status", statusFilter);
    if (priorityFilter !== "ALL") params.set("priority", priorityFilter);
    params.set("page", String(nextPage));
    return `/projects?${params.toString()}`;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            مدیریت پروژه‌ها
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            مرکز یکپارچه برنامه‌های اجرایی، تجهیزات، فاکتورها و مستندات هر پروژه
          </p>
        </div>
        <Button
          type="button"
          onClick={() => setModalState({ open: true })}
        >
          <Plus className="h-4 w-4" />
          <span>پروژه جدید</span>
        </Button>
      </div>

      {/* Filters */}
      <Card className="p-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            liveFilters.applyNow();
          }}
          className="flex flex-col md:flex-row gap-2"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute start-3 top-3 h-4 w-4 text-slate-400" />
            <Input
              name="q"
              value={liveFilters.values.q}
              onChange={(e) => liveFilters.setDebounced("q", e.target.value)}
              placeholder="جست‌وجو بر اساس کد، نام پروژه، کارفرما یا نوع..."
              className="ps-9"
            />
          </div>
          <Select
            name="status"
            value={liveFilters.values.status}
            onChange={(e) =>
              liveFilters.setImmediate(
                "status",
                e.target.value as ProjectStatus | "ALL"
              )
            }
            className="md:w-44"
          >
            <option value="ALL">همه وضعیت‌ها</option>
            {Object.entries(PROJECT_STATUS_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </Select>
          <Select
            name="priority"
            value={liveFilters.values.priority}
            onChange={(e) =>
              liveFilters.setImmediate(
                "priority",
                e.target.value as Priority | "ALL"
              )
            }
            className="md:w-40"
          >
            <option value="ALL">همه اولویت‌ها</option>
            {Object.entries(PRIORITY_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </Select>
        </form>
        {liveFilters.hasActiveFilters && (
          <div className="mt-2 flex justify-end">
            <button
              type="button"
              onClick={liveFilters.clearFilters}
              className="text-xs text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 cursor-pointer"
            >
              پاک‌کردن فیلترها
            </button>
          </div>
        )}
      </Card>

      {items.length === 0 ? (
        <EmptyState
          title="پروژه‌ای یافت نشد"
          description="اولین پروژه شرکت را ثبت کنید تا برنامه‌های اجرایی، تجهیزات و فاکتورها به آن متصل شوند."
          action={
            <Button
              type="button"
              onClick={() => setModalState({ open: true })}
            >
              <Plus className="h-4 w-4" />
              <span>ثبت پروژه جدید</span>
            </Button>
          }
        />
      ) : (
        <>
          {/* Desktop Table */}
          <Card className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead className="border-b border-slate-200 bg-slate-50/70 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-medium">کد</th>
                  <th className="px-4 py-3 font-medium">نام پروژه</th>
                  <th className="px-4 py-3 font-medium">کارفرما</th>
                  <th className="px-4 py-3 font-medium">وضعیت</th>
                  <th className="px-4 py-3 font-medium">اولویت</th>
                  <th className="px-4 py-3 font-medium">پایان پیش‌بینی</th>
                  <th className="px-4 py-3 font-medium">آمار</th>
                  <th className="px-4 py-3 font-medium">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {items.map((p) => {
                  const st = PROJECT_STATUS_LABELS[p.status];
                  const pr = PRIORITY_LABELS[p.priority];
                  return (
                    <tr
                      key={p.id}
                      className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-4 py-3 font-mono text-xs text-slate-500" dir="ltr">
                        {p.code}
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                        <Link
                          href={`/projects/${p.id}`}
                          className="hover:text-blue-600 dark:hover:text-blue-400"
                        >
                          {p.name}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                        {p.clientName}
                      </td>
                      <td className="px-4 py-3">
                        <Badge className={st.className}>{st.label}</Badge>
                      </td>
                      <td className="px-4 py-3">
                        <Badge className={pr.className}>{pr.label}</Badge>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {p.expectedEndDateLabel ?? "—"}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {toPersianDigits(p.counts.scheduleEvents)} برنامه •{" "}
                        {toPersianDigits(p.counts.equipment)} تجهیز •{" "}
                        {toPersianDigits(p.counts.invoices)} فاکتور
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1">
                          <Link
                            href={`/projects/${p.id}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                            title="مشاهده جزئیات"
                          >
                            <Eye className="h-4 w-4" />
                          </Link>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() =>
                              setModalState({ open: true, editing: p })
                            }
                            title="ویرایش"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </Button>
                          <ConfirmDialog
                            triggerIcon={<Trash2 className="h-3.5 w-3.5 text-rose-500" />}
                            triggerAriaLabel="حذف پروژه"
                            triggerVariant="ghost"
                            triggerSize="icon"
                            triggerClassName="h-8 w-8"
                            title="حذف پروژه"
                            description={
                              p.counts.tasks > 0 || p.counts.scheduleEvents > 0
                                ? `پروژه «${p.name}» دارای ${toPersianDigits(p.counts.tasks)} تسک و ${toPersianDigits(p.counts.scheduleEvents)} برنامه است که با تایید شما هم‌زمان به سطل زباله منتقل می‌شوند.`
                                : `آیا از حذف پروژه «${p.name}» مطمئن هستید؟`
                            }
                            confirmLabel="حذف شود"
                            onConfirm={() => archiveProjectAction(p.id, false)}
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
          <div className="md:hidden space-y-3">
            {items.map((p) => {
              const st = PROJECT_STATUS_LABELS[p.status];
              const pr = PRIORITY_LABELS[p.priority];
              return (
                <Card key={p.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono text-[11px] text-slate-400">
                        {p.code}
                      </span>
                      <Link
                        href={`/projects/${p.id}`}
                        className="block font-bold text-slate-900 dark:text-white"
                      >
                        {p.name}
                      </Link>
                      <p className="text-xs text-slate-500">{p.clientName}</p>
                    </div>
                    <Badge className={st.className}>{st.label}</Badge>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <Badge className={pr.className}>{pr.label}</Badge>
                    {p.expectedEndDateLabel && (
                      <span className="text-slate-500">
                        پایان: {p.expectedEndDateLabel}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                    <Link
                      href={`/projects/${p.id}`}
                      className="text-xs font-medium text-blue-600 dark:text-blue-400"
                    >
                      باز کردن پرونده پروژه
                    </Link>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          setModalState({ open: true, editing: p })
                        }
                      >
                        ویرایش
                      </Button>
                      <ConfirmDialog
                        triggerLabel="حذف"
                        triggerIcon={<Trash2 className="h-3.5 w-3.5 text-rose-500" />}
                        triggerVariant="ghost"
                        title="حذف پروژه"
                        description={
                          p.counts.tasks > 0 || p.counts.scheduleEvents > 0
                            ? `پروژه «${p.name}» دارای ${toPersianDigits(p.counts.tasks)} تسک و ${toPersianDigits(p.counts.scheduleEvents)} برنامه است که هم‌زمان به سطل زباله منتقل می‌شوند.`
                            : `آیا از حذف پروژه «${p.name}» مطمئن هستید؟`
                        }
                        confirmLabel="حذف شود"
                        onConfirm={() => archiveProjectAction(p.id, false)}
                      />
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>

          <Pagination
            page={page}
            pageSize={pageSize}
            total={total}
            buildHref={buildPageHref}
          />
        </>
      )}

      <ProjectFormModal
        open={modalState.open}
        editing={modalState.editing}
        onClose={() => setModalState({ open: false })}
      />
    </div>
  );
}
