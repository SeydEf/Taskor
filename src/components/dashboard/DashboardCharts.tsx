"use client";

import Link from "next/link";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Coins,
  FolderKanban,
  Gauge,
  TrendingUp,
  Wrench,
} from "lucide-react";
import type { DashboardPayload } from "@/modules/reports/dashboard";
import { PROJECT_STATUS_LABELS } from "@/lib/labels";
import { formatToman, toPersianDigits } from "@/lib/persian";
import { cn } from "@/lib/utils";
import { Badge, Card } from "@/components/ui/primitives";

interface DashboardChartsProps {
  data: DashboardPayload;
  selectedProjectId: string | null;
  onSelectProject: (projectId: string | null) => void;
}

const RANGE_LABELS = {
  "7d": "۷ روز اخیر",
  "30d": "۳۰ روز اخیر",
  "90d": "۹۰ روز اخیر",
} as const;

export function DashboardCharts({
  data,
  selectedProjectId,
  onSelectProject,
}: DashboardChartsProps) {
  const velocityData = data.scheduleVelocity.map((p) => ({
    label: toPersianDigits(p.label),
    برنامه‌ریزی‌شده: p.scheduled,
    انجام‌شده: p.completed,
  }));

  const totalScheduledInPeriod = data.scheduleVelocity.reduce(
    (s, d) => s + d.scheduled,
    0
  );
  const totalCompletedInPeriod = data.scheduleVelocity.reduce(
    (s, d) => s + d.completed,
    0
  );

  const capacityMembers = data.teamCapacity.members.slice(0, 8);

  const equipmentMax = Math.max(
    1,
    ...data.equipmentFunnel.map((s) => s.count)
  );
  const totalEquipmentActive = data.equipmentFunnel.reduce(
    (s, item) => s + item.count,
    0
  );

  const invoiceBarData = data.invoicePipeline.byStatus
    .filter((s) => s.count > 0 || s.isPending)
    .map((s) => ({
      name: s.label,
      میلیون‌تومان: s.amountMillions,
      تعداد: s.count,
      rawAmount: s.amount,
      isPending: s.isPending,
      status: s.status,
    }));

  const invoiceTrendData = data.invoicePipeline.trend.map((t) => ({
    label: toPersianDigits(t.label),
    میلیون‌تومان: t.amountMillions,
    تعداد: t.count,
  }));

  return (
    <div className="space-y-4">
      {/* Row 1: Task Velocity Trend + Team Capacity & Workload */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* 1. Task Velocity */}
        <Card className="xl:col-span-7 p-4 sm:p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <TrendingUp className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  روند بهره‌وری و اجرای برنامه‌های اجرایی
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  مقایسه کل برنامه‌ها (خط‌چین) و برنامه‌های انجام‌شده در {RANGE_LABELS[data.range]}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 text-xs">
              <div className="rounded-lg bg-slate-100 px-2.5 py-1 dark:bg-slate-800">
                <span className="text-slate-500 dark:text-slate-400">برنامه‌ریزی‌شده: </span>
                <strong className="text-blue-600 dark:text-blue-400">
                  {toPersianDigits(totalScheduledInPeriod)}
                </strong>
              </div>
              <div className="rounded-lg bg-emerald-50 px-2.5 py-1 dark:bg-emerald-500/15">
                <span className="text-slate-500 dark:text-slate-300">انجام‌شده: </span>
                <strong className="text-emerald-600 dark:text-emerald-400">
                  {toPersianDigits(totalCompletedInPeriod)}
                </strong>
              </div>
            </div>
          </div>

          <div className="h-64 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={velocityData}
                margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="completedGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="createdGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.18} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="rgba(148, 163, 184, 0.25)"
                />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: "#64748b" }}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: "#64748b" }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => toPersianDigits(v)}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: "12px",
                    border: "1px solid rgba(148,163,184,0.3)",
                    fontSize: "12px",
                    direction: "rtl",
                  }}
                  formatter={(value: unknown, name: unknown) => [
                    toPersianDigits(String(value ?? 0)),
                    String(name ?? ""),
                  ]}
                />
                <Area
                  type="monotone"
                  dataKey="برنامه‌ریزی‌شده"
                  stroke="#3b82f6"
                  strokeWidth={2}
                  strokeDasharray="5 4"
                  fill="url(#createdGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="انجام‌شده"
                  stroke="#10b981"
                  strokeWidth={2.5}
                  fill="url(#completedGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          {/* ScheduleEvent Status Compact Distribution */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-1.5">
              {data.scheduleStatusBreakdown.map((st) => (
                <Link
                  key={st.status}
                  href="/daily?view=kanban"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200/80 bg-slate-50 px-2 py-1 hover:border-blue-300 dark:border-slate-800 dark:bg-slate-800/60"
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: st.color }}
                  />
                  <span className="text-slate-600 dark:text-slate-300">{st.name}:</span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {toPersianDigits(st.count)}
                  </span>
                </Link>
              ))}
            </div>
            <Link
              href="/calendar"
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
            >
              <span>تقویم برنامه‌ها</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </Card>

        {/* 2. Team Capacity & Workload */}
        <Card className="xl:col-span-5 p-4 sm:p-5 flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-400">
                <Gauge className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  ظرفیت و بار کاری نیروها (هفته جاری)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  ساعات برنامه‌ریزی‌شده نسبت به ظرفیت کاری هفتگی
                </p>
              </div>
            </div>
            <Link
              href="/capacity"
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline dark:text-blue-400 shrink-0"
            >
              <span>ماتریس ظرفیت</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-2.5 text-center text-xs dark:bg-slate-800/70">
            <div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">میانگین اشغال</p>
              <p className="mt-0.5 text-base font-bold text-slate-900 dark:text-white">
                {toPersianDigits(data.teamCapacity.summary.avgUtilization)}٪
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">ساعت پرشده / کل</p>
              <p className="mt-0.5 text-base font-bold text-blue-600 dark:text-blue-400">
                {toPersianDigits(data.teamCapacity.summary.totalScheduledHours)} /{" "}
                {toPersianDigits(data.teamCapacity.summary.totalCapacityHours)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">دارای تداخل</p>
              <p
                className={cn(
                  "mt-0.5 text-base font-bold",
                  data.teamCapacity.summary.conflictStaffCount > 0
                    ? "text-rose-600 dark:text-rose-400"
                    : "text-emerald-600 dark:text-emerald-400"
                )}
              >
                {toPersianDigits(data.teamCapacity.summary.conflictStaffCount)} نفر
              </p>
            </div>
          </div>

          {capacityMembers.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-400">
              نیروی فعالی برای نمایش ظرفیت ثبت نشده است.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-64 overflow-y-auto pe-1">
              {capacityMembers.map((m) => {
                const isOver = m.utilizationPercent > 100;
                const isHigh = m.utilizationPercent >= 80 && !isOver;
                const barWidth = Math.min(100, m.utilizationPercent);
                return (
                  <div key={m.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                          {m.name}
                        </span>
                        {m.conflictDaysCount > 0 && (
                          <span className="inline-flex items-center gap-0.5 rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-700 dark:bg-rose-500/20 dark:text-rose-300 shrink-0">
                            <AlertTriangle className="h-2.5 w-2.5" aria-hidden="true" />
                            تداخل
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0 text-[11px] text-slate-500 dark:text-slate-400">
                        <span>
                          {toPersianDigits(m.scheduledHours)} از{" "}
                          {toPersianDigits(m.capacityHours)} س
                        </span>
                        <span
                          className={cn(
                            "font-bold w-9 text-left",
                            isOver
                              ? "text-rose-600 dark:text-rose-400"
                              : isHigh
                                ? "text-amber-600 dark:text-amber-400"
                                : "text-emerald-600 dark:text-emerald-400"
                          )}
                        >
                          {toPersianDigits(m.utilizationPercent)}٪
                        </span>
                      </div>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className={cn(
                          "h-full rounded-full transition-all",
                          isOver
                            ? "bg-rose-500"
                            : isHigh
                              ? "bg-amber-500"
                              : "bg-cyan-500"
                        )}
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      {/* Row 2: Equipment Repair Funnel + Invoice Financial Pipeline */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* 3. Equipment & Repairs Funnel */}
        <Card className="xl:col-span-5 p-4 sm:p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
                <Wrench className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  قیف جریان تجهیزات و تعمیرات
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {toPersianDigits(data.recentMovementsCount)} جابجایی ثبت‌شده در{" "}
                  {RANGE_LABELS[data.range]}
                </p>
              </div>
            </div>
            <Link
              href="/equipment"
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline dark:text-blue-400 shrink-0"
            >
              <span>تجهیزات</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          <div className="space-y-2.5">
            {data.equipmentFunnel.map((stage) => {
              const pctWidth = Math.max(
                stage.count > 0 ? 12 : 4,
                Math.round((stage.count / equipmentMax) * 100)
              );
              const sharePct =
                totalEquipmentActive > 0
                  ? Math.round((stage.count / totalEquipmentActive) * 100)
                  : 0;
              return (
                <Link
                  key={stage.status}
                  href={`/equipment?status=${stage.status}`}
                  className="block group rounded-xl border border-transparent p-1.5 -mx-1.5 hover:border-slate-200 hover:bg-slate-50/70 dark:hover:border-slate-800 dark:hover:bg-slate-800/40"
                >
                  <div className="flex items-center justify-between text-xs mb-1">
                    <div className="flex items-center gap-1.5">
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {stage.label}
                      </span>
                      {stage.isBottleneck && stage.count > 0 && (
                        <Badge className="bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300 text-[10px]">
                          گلوگاه تعمیر
                        </Badge>
                      )}
                      {stage.status === "READY_FOR_DELIVERY" && stage.count > 0 && (
                        <Badge className="bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300 text-[10px]">
                          آماده تحویل
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                      <span>{toPersianDigits(sharePct)}٪</span>
                      <span className="font-bold text-slate-900 dark:text-white">
                        {toPersianDigits(stage.count)} قلم ({toPersianDigits(stage.quantitySum)} عدد)
                      </span>
                    </div>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all",
                        stage.isBottleneck
                          ? "bg-amber-500"
                          : stage.status === "READY_FOR_DELIVERY" ||
                              stage.status === "DELIVERED"
                            ? "bg-emerald-500"
                            : "bg-blue-500"
                      )}
                      style={{ width: `${pctWidth}%` }}
                    />
                  </div>
                </Link>
              );
            })}
          </div>
        </Card>

        {/* 4. Invoices Financial Analysis */}
        <Card className="xl:col-span-7 p-4 sm:p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400">
                <Coins className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  تحلیل مالی و وضعیت فاکتورها
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  مبالغ بر حسب میلیون تومان در هر مرحله و روند ثبت فاکتورها
                </p>
              </div>
            </div>
            <Link
              href="/invoices"
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline dark:text-blue-400 shrink-0"
            >
              <span>مدیریت فاکتورها</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-2.5 dark:border-slate-800 dark:bg-slate-800/50">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">کل مبلغ فاکتورهای فعال</p>
              <p className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white">
                {formatToman(BigInt(data.invoicePipeline.totalAmount || "0"))}
              </p>
            </div>
            <div className="rounded-xl border border-amber-200/80 bg-amber-50/60 p-2.5 dark:border-amber-900/60 dark:bg-amber-950/30">
              <p className="text-[11px] text-amber-800 dark:text-amber-300">در جریان / انتظار اقدام</p>
              <p className="mt-0.5 text-sm font-bold text-amber-700 dark:text-amber-300">
                {formatToman(BigInt(data.invoicePipeline.pendingAmount || "0"))}
              </p>
            </div>
            <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/60 p-2.5 dark:border-emerald-900/60 dark:bg-emerald-950/30">
              <p className="text-[11px] text-emerald-800 dark:text-emerald-300">تحویل به بازرگانی/حسابداری</p>
              <p className="mt-0.5 text-sm font-bold text-emerald-700 dark:text-emerald-300">
                {formatToman(BigInt(data.invoicePipeline.handedAmount || "0"))}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
            <div className="lg:col-span-7 h-56" dir="ltr">
              {invoiceBarData.length === 0 ? (
                <div className="flex h-full items-center justify-center text-xs text-slate-400">
                  فاکتوری ثبت نشده است.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={invoiceBarData}
                    margin={{ top: 8, right: 8, left: -12, bottom: 20 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="rgba(148, 163, 184, 0.2)"
                    />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 10, fill: "#64748b" }}
                      interval={0}
                      angle={-18}
                      textAnchor="end"
                      height={48}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: "#64748b" }}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(v) => toPersianDigits(v)}
                    />
                    <Tooltip
                      contentStyle={{
                        borderRadius: "12px",
                        border: "1px solid rgba(148,163,184,0.3)",
                        fontSize: "12px",
                        direction: "rtl",
                      }}
                      formatter={(_val, _name, item) => {
                        const raw = item?.payload?.rawAmount ?? "0";
                        const cnt = item?.payload?.تعداد ?? 0;
                        return [
                          `${formatToman(BigInt(raw))} (${toPersianDigits(cnt)} فقره)`,
                          "مبلغ",
                        ];
                      }}
                    />
                    <Bar dataKey="میلیون‌تومان" radius={[6, 6, 0, 0]}>
                      {invoiceBarData.map((entry) => (
                        <Cell
                          key={entry.status}
                          fill={entry.isPending ? "#f59e0b" : "#10b981"}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>

            <div className="lg:col-span-5 h-56 flex flex-col justify-between rounded-xl border border-slate-100 bg-slate-50/50 p-3 dark:border-slate-800 dark:bg-slate-800/30">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                روند ثبت مالی در {RANGE_LABELS[data.range]} (میلیون تومان)
              </p>
              <div className="h-40 w-full" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={invoiceTrendData}
                    margin={{ top: 6, right: 4, left: -20, bottom: 0 }}
                  >
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 10, fill: "#64748b" }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 10, fill: "#64748b" }}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(v) => toPersianDigits(v)}
                    />
                    <Tooltip
                      contentStyle={{
                        borderRadius: "10px",
                        fontSize: "11px",
                        direction: "rtl",
                      }}
                      formatter={(val: unknown) => [
                        `${toPersianDigits(String(val ?? 0))} میلیون تومان`,
                        "مبلغ دوره",
                      ]}
                    />
                    <Bar
                      dataKey="میلیون‌تومان"
                      fill="#3b82f6"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </Card>
      </div>

      {/* Row 3: Project Health Matrix (Synced with 3D Isometric Towers) */}
      <Card className="p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
              <FolderKanban className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                ماتریس سلامت و پیشرفت پروژه‌ها
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                همگام با برج‌های سه‌بعدی • برای فیلتر کل داشبورد روی ردیف پروژه کلیک کنید
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {selectedProjectId && (
              <button
                type="button"
                onClick={() => onSelectProject(null)}
                className="rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-blue-100 dark:bg-blue-500/20 dark:text-blue-300 cursor-pointer"
              >
                نمایش همه پروژه‌ها
              </button>
            )}
            <Link
              href="/projects"
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
            >
              <span>همه پروژه‌ها</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {data.projectHealth.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-400">
            پروژه‌ای برای نمایش ثبت نشده است.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-2.5 pe-3 font-semibold">پروژه</th>
                  <th className="py-2.5 px-3 font-semibold">وضعیت</th>
                  <th className="py-2.5 px-3 font-semibold min-w-[140px]">پیشرفت برنامه‌ها</th>
                  <th className="py-2.5 px-3 font-semibold text-center">عقب‌افتاده</th>
                  <th className="py-2.5 px-3 font-semibold text-center">برنامه امروز</th>
                  <th className="py-2.5 px-3 font-semibold text-center">تجهیز (تعمیر)</th>
                  <th className="py-2.5 px-3 font-semibold text-center">فاکتور منتظر</th>
                  <th className="py-2.5 ps-3 font-semibold text-left">شاخص سلامت</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {data.projectHealth.map((proj) => {
                  const st = PROJECT_STATUS_LABELS[proj.status];
                  const isSelected = selectedProjectId === proj.id;
                  return (
                    <tr
                      key={proj.id}
                      onClick={() =>
                        onSelectProject(isSelected ? null : proj.id)
                      }
                      className={cn(
                        "transition-colors cursor-pointer",
                        isSelected
                          ? "bg-blue-50/80 dark:bg-blue-500/15"
                          : "hover:bg-slate-50 dark:hover:bg-slate-800/40"
                      )}
                    >
                      <td className="py-2.5 pe-3">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {proj.name}
                          </span>
                          <Badge className="text-[10px]">{proj.code}</Badge>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {proj.clientName}
                        </p>
                      </td>
                      <td className="py-2.5 px-3">
                        <Badge className={st.className}>{st.label}</Badge>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-2">
                          <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                            <div
                              className="h-full rounded-full bg-emerald-500"
                              style={{ width: `${proj.completionRate}%` }}
                            />
                          </div>
                          <span className="font-semibold text-slate-700 dark:text-slate-300 w-10 text-left">
                            {toPersianDigits(proj.completionRate)}٪
                          </span>
                        </div>
                        <p className="mt-0.5 text-[10px] text-slate-400">
                          {toPersianDigits(proj.completedEvents)} از{" "}
                          {toPersianDigits(proj.totalEvents)} برنامه
                        </p>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span
                          className={cn(
                            "font-bold",
                            proj.overdueEvents > 0
                              ? "text-rose-600 dark:text-rose-400"
                              : "text-slate-400"
                          )}
                        >
                          {toPersianDigits(proj.overdueEvents)}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center font-medium text-cyan-600 dark:text-cyan-400">
                        {toPersianDigits(proj.todayEventsCount)}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span className="text-slate-700 dark:text-slate-300">
                          {toPersianDigits(proj.equipmentCount)}
                        </span>
                        {proj.inRepairEquipmentCount > 0 && (
                          <span className="text-amber-600 dark:text-amber-400 font-semibold">
                            {" "}
                            ({toPersianDigits(proj.inRepairEquipmentCount)})
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span
                          className={cn(
                            "font-semibold",
                            proj.pendingInvoiceCount > 0
                              ? "text-amber-600 dark:text-amber-400"
                              : "text-slate-400"
                          )}
                        >
                          {toPersianDigits(proj.pendingInvoiceCount)}
                        </span>
                      </td>
                      <td className="py-2.5 ps-3 text-left">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold",
                            proj.healthScore >= 80
                              ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300"
                              : proj.healthScore >= 55
                                ? "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300"
                                : "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300"
                          )}
                        >
                          {proj.healthScore >= 80 ? (
                            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                          ) : (
                            <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                          )}
                          {toPersianDigits(proj.healthScore)}٪
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
