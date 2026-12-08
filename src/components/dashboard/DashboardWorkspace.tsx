"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Clock,
  FilterX,
  FolderKanban,
  Gauge,
  KanbanSquare,
  Radio,
  ReceiptText,
  RefreshCw,
  Wrench,
} from "lucide-react";
import type {
  DashboardPayload,
  DashboardRange,
} from "@/modules/reports/dashboard";
import { formatTehranTime } from "@/lib/jalali";
import { formatToman, toPersianDigits } from "@/lib/persian";
import { cn } from "@/lib/utils";
import { Badge, Card } from "@/components/ui/primitives";
import { DashboardCharts } from "./DashboardCharts";
import { DashboardOperationsPanels } from "./DashboardOperationsPanels";

const Operations3DScene = dynamic(
  () => import("./Operations3DScene").then((m) => m.Operations3DScene),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[420px] items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
        در حال راه‌اندازی صحنه سه‌بعدی مرکز فرماندهی…
      </div>
    ),
  }
);

const RANGE_OPTIONS: { value: DashboardRange; label: string }[] = [
  { value: "7d", label: "۷ روز" },
  { value: "30d", label: "۳۰ روز" },
  { value: "90d", label: "۹۰ روز" },
];

export function DashboardWorkspace({
  initialData,
}: {
  initialData: DashboardPayload;
}) {
  const [data, setData] = useState<DashboardPayload>(initialData);
  const [range, setRange] = useState<DashboardRange>(initialData.range);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(
    initialData.selectedProjectId
  );
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(false);

  const loadDashboard = useCallback(
    async (nextRange: DashboardRange, nextProjectId: string | null) => {
      setLoading(true);
      setFetchError(null);
      try {
        const params = new URLSearchParams({ range: nextRange });
        if (nextProjectId) params.set("projectId", nextProjectId);
        const res = await fetch(`/api/dashboard?${params.toString()}`, {
          cache: "no-store",
        });
        if (!res.ok) {
          throw new Error("خطا در دریافت داده‌های داشبورد");
        }
        const payload = (await res.json()) as DashboardPayload;
        setData(payload);
      } catch (err) {
        setFetchError(
          err instanceof Error ? err.message : "خطا در بروزرسانی داشبورد"
        );
      } finally {
        setLoading(false);
      }
    },
    []
  );

  function handleRangeChange(nextRange: DashboardRange) {
    setRange(nextRange);
    void loadDashboard(nextRange, selectedProjectId);
  }

  function handleSelectProject(nextProjectId: string | null) {
    setSelectedProjectId(nextProjectId);
    void loadDashboard(range, nextProjectId);
  }

  useEffect(() => {
    if (!autoRefresh) return;
    const timer = setInterval(() => {
      void loadDashboard(range, selectedProjectId);
    }, 60_000);
    return () => clearInterval(timer);
  }, [autoRefresh, range, selectedProjectId, loadDashboard]);

  const activeProject = useMemo(
    () =>
      selectedProjectId
        ? data.projectHealth.find((p) => p.id === selectedProjectId) ?? null
        : null,
    [data.projectHealth, selectedProjectId]
  );

  const { counts } = data;

  const kpis = [
    {
      label: "تسک‌های باز / در جریان",
      value: `${toPersianDigits(counts.openTaskCount)} / ${toPersianDigits(counts.inProgressTaskCount)}`,
      sub: `${toPersianDigits(counts.completedInRangeCount)} تکمیل‌شده در دوره`,
      href: data.inProgressStatusId
        ? `/tasks?statusId=${data.inProgressStatusId}`
        : "/tasks",
      tone: "blue" as const,
      icon: KanbanSquare,
    },
    {
      label: "تسک‌های عقب‌افتاده",
      value: toPersianDigits(counts.overdueTaskCount),
      sub: `${toPersianDigits(counts.approachingDeadlineCount)} نزدیک به سررسید`,
      href: "/tasks?overdue=1",
      tone: counts.overdueTaskCount > 0 ? ("rose" as const) : ("emerald" as const),
      icon: AlertTriangle,
    },
    {
      label: "برنامه امروز / تداخل",
      value: `${toPersianDigits(counts.todayEventCount)} / ${toPersianDigits(counts.conflictTodayCount)}`,
      sub: `${toPersianDigits(counts.engagedTodayCount)} نیروی درگیر امروز`,
      href: "/daily",
      tone: counts.conflictTodayCount > 0 ? ("rose" as const) : ("cyan" as const),
      icon: Clock,
    },
    {
      label: "اشغال ظرفیت تیم",
      value: `${toPersianDigits(data.teamCapacity.summary.avgUtilization)}٪`,
      sub: `${toPersianDigits(data.teamCapacity.summary.totalScheduledHours)} از ${toPersianDigits(data.teamCapacity.summary.totalCapacityHours)} ساعت`,
      href: "/capacity",
      tone:
        data.teamCapacity.summary.overloadedCount > 0
          ? ("amber" as const)
          : ("default" as const),
      icon: Gauge,
    },
    {
      label: "پروژه‌های فعال",
      value: `${toPersianDigits(counts.activeProjectCount)} از ${toPersianDigits(counts.totalProjectCount)}`,
      sub: activeProject
        ? `فیلتر: ${activeProject.code}`
        : "کل سبد پروژه‌ها",
      href: "/projects?status=ACTIVE",
      tone: "default" as const,
      icon: FolderKanban,
    },
    {
      label: "تجهیزات تعمیر / آماده",
      value: `${toPersianDigits(counts.inRepairEquipmentCount + counts.waitingPartsEquipmentCount)} / ${toPersianDigits(counts.readyEquipmentCount)}`,
      sub: `از مجموع ${toPersianDigits(counts.totalEquipmentCount)} تجهیز`,
      href: "/equipment?status=IN_REPAIR",
      tone:
        counts.readyEquipmentCount > 0
          ? ("emerald" as const)
          : counts.inRepairEquipmentCount > 0
            ? ("amber" as const)
            : ("default" as const),
      icon: Wrench,
    },
    {
      label: "فاکتورهای در انتظار",
      value: toPersianDigits(counts.pendingInvoiceCount),
      sub: formatToman(BigInt(counts.pendingInvoiceAmount || "0")),
      href: "/invoices?status=WAITING_COMMERCE",
      tone: counts.pendingInvoiceCount > 0 ? ("amber" as const) : ("default" as const),
      icon: ReceiptText,
    },
  ];

  const toneStyles: Record<
    (typeof kpis)[number]["tone"],
    { value: string; badge: string }
  > = {
    blue: {
      value: "text-blue-600 dark:text-blue-400",
      badge: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
    },
    cyan: {
      value: "text-cyan-600 dark:text-cyan-400",
      badge: "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400",
    },
    rose: {
      value: "text-rose-600 dark:text-rose-400",
      badge: "bg-rose-500/10 text-rose-600 dark:text-rose-400",
    },
    amber: {
      value: "text-amber-600 dark:text-amber-400",
      badge: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
    },
    emerald: {
      value: "text-emerald-600 dark:text-emerald-400",
      badge: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
    },
    default: {
      value: "text-slate-900 dark:text-white",
      badge: "bg-slate-500/10 text-slate-600 dark:text-slate-300",
    },
  };

  return (
    <div className="space-y-5">
      {/* Executive Header + Controls */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              مرکز فرماندهی و داشبورد مدیریتی
            </h1>
            {activeProject && (
              <Badge className="bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300 gap-1">
                <span>پروژه: {activeProject.name}</span>
                <button
                  type="button"
                  onClick={() => handleSelectProject(null)}
                  className="hover:text-rose-600 cursor-pointer"
                  aria-label="حذف فیلتر پروژه"
                >
                  <FilterX className="h-3 w-3" aria-hidden="true" />
                </button>
              </Badge>
            )}
          </div>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {data.todayLabel} • آخرین بروزرسانی ساعت{" "}
            {formatTehranTime(data.generatedAtIso)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Range Switcher */}
          <div
            className="inline-flex rounded-xl border border-slate-200 bg-white p-0.5 dark:border-slate-800 dark:bg-slate-900"
            role="group"
            aria-label="بازه زمانی نمودارها"
          >
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => handleRangeChange(opt.value)}
                className={cn(
                  "rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                  range === opt.value
                    ? "bg-blue-600 text-white"
                    : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Refresh + Auto-refresh */}
          <button
            type="button"
            onClick={() => void loadDashboard(range, selectedProjectId)}
            disabled={loading}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
          >
            <RefreshCw
              className={cn("h-3.5 w-3.5", loading && "animate-spin")}
              aria-hidden="true"
            />
            <span>بروزرسانی</span>
          </button>

          <button
            type="button"
            onClick={() => setAutoRefresh((v) => !v)}
            aria-pressed={autoRefresh}
            className={cn(
              "inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors cursor-pointer",
              autoRefresh
                ? "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
            )}
          >
            <Radio
              className={cn("h-3.5 w-3.5", autoRefresh && "animate-pulse")}
              aria-hidden="true"
            />
            <span className="hidden sm:inline">زنده (۶۰ث)</span>
          </button>

          <Link
            href="/daily"
            className="inline-flex h-9 items-center rounded-xl bg-blue-600 px-3.5 text-xs font-medium text-white hover:bg-blue-700"
          >
            برنامه امروز
          </Link>
          <Link
            href="/tasks"
            className="hidden sm:inline-flex h-9 items-center rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            برد کانبان
          </Link>
        </div>
      </div>

      {/* Fetch error banner */}
      {fetchError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-800 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-200"
        >
          {fetchError}
        </div>
      )}

      {/* Live Operational Alerts */}
      {data.liveAlerts.length > 0 && (
        <Card
          role="status"
          className="p-3 border-amber-200/90 bg-amber-50/75 dark:border-amber-900/60 dark:bg-amber-950/30"
        >
          <div className="flex items-start gap-2.5">
            <Bell className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
              <span className="font-bold text-amber-900 dark:text-amber-200">
                هشدارهای عملیاتی:
              </span>
              {data.liveAlerts.map((al) => (
                <Link
                  key={al.id}
                  href={al.href}
                  className={cn(
                    "inline-flex items-center gap-1 font-medium hover:underline",
                    al.severity === "critical"
                      ? "text-rose-700 dark:text-rose-300"
                      : al.severity === "success"
                        ? "text-emerald-700 dark:text-emerald-300"
                        : "text-amber-800 dark:text-amber-300"
                  )}
                >
                  {al.severity === "critical" ? (
                    <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                  ) : al.severity === "success" ? (
                    <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                  ) : null}
                  <span>{toPersianDigits(al.text)}</span>
                </Link>
              ))}
            </div>
          </div>
        </Card>
      )}

      {/* 7 High-Signal KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-3">
        {kpis.map((k) => {
          const Icon = k.icon;
          const st = toneStyles[k.tone];
          return (
            <Link key={k.label} href={k.href} className="block group">
              <Card className="p-3.5 h-full transition-all hover:border-blue-300 hover:shadow-sm dark:hover:border-blue-700">
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                    {k.label}
                  </span>
                  <span
                    className={cn(
                      "flex h-6 w-6 shrink-0 items-center justify-center rounded-lg",
                      st.badge
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </div>
                <p className={cn("mt-2 text-lg sm:text-xl font-bold", st.value)}>
                  {k.value}
                </p>
                <p className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400 truncate">
                  {k.sub}
                </p>
              </Card>
            </Link>
          );
        })}
      </div>

      {/* Interactive Three.js 3D Command Center */}
      <Operations3DScene
        projects={data.projectHealth}
        stations={data.pipelineStations}
        healthScore={data.counts.healthScore}
        selectedProjectId={selectedProjectId}
        onSelectProject={handleSelectProject}
      />

      {/* Precision 2D Charts + Project Health Matrix */}
      <DashboardCharts
        data={data}
        selectedProjectId={selectedProjectId}
        onSelectProject={handleSelectProject}
      />

      {/* Today's Timeline, Urgent Tasks & Activity Feed */}
      <DashboardOperationsPanels data={data} />
    </div>
  );
}
