import type {
  EntityType,
  EquipmentStatus,
  InvoiceStatus,
  Priority,
  ProjectStatus,
  ScheduleStatus,
} from "@prisma/client";
import { db } from "@/lib/db";
import {
  addTehranDays,
  formatJalaliAscii,
  formatJalaliDate,
  formatJalaliWeekday,
  getTehranDayBounds,
  getTehranWallParts,
} from "@/lib/jalali";
import {
  EQUIPMENT_STATUS_LABELS,
  INVOICE_STATUS_LABELS,
  PRIORITY_LABELS,
} from "@/lib/labels";
import { getWeeklyCapacityMatrix } from "@/modules/capacity/service";
import { findConflictsInMemory } from "@/modules/capacity/overlap";

export type DashboardRange = "7d" | "30d" | "90d";

export interface DashboardFilterOptions {
  range?: DashboardRange;
  projectId?: string | null;
}

export interface DashboardAlert {
  id: string;
  severity: "critical" | "warning" | "info" | "success";
  text: string;
  href: string;
}

export interface PipelineStationMetric {
  key: "tasks" | "schedule" | "equipment" | "invoices";
  label: string;
  subtitle: string;
  total: number;
  bottleneckCount: number;
  bottleneckLabel: string;
  healthScore: number;
  href: string;
  accentHex: string;
}

export interface ProjectHealthItem {
  id: string;
  code: string;
  name: string;
  clientName: string;
  status: ProjectStatus;
  priority: Priority;
  totalTasks: number;
  completedTasks: number;
  inProgressTasks: number;
  openTasks: number;
  overdueTasks: number;
  completionRate: number;
  todayEventsCount: number;
  equipmentCount: number;
  inRepairEquipmentCount: number;
  invoiceCount: number;
  pendingInvoiceCount: number;
  invoiceTotalAmount: string;
  healthScore: number;
}

export interface TaskVelocityPoint {
  dateKey: string;
  label: string;
  created: number;
  completed: number;
}

export interface TeamMemberCapacityItem {
  id: string;
  name: string;
  jobTitle: string | null;
  utilizationPercent: number;
  scheduledHours: number;
  capacityHours: number;
  openTasksCount: number;
  todayEventsCount: number;
  conflictDaysCount: number;
}

export interface EquipmentFunnelStage {
  status: EquipmentStatus;
  label: string;
  count: number;
  quantitySum: number;
  isBottleneck: boolean;
}

export interface InvoiceStageMetric {
  status: InvoiceStatus;
  label: string;
  count: number;
  amount: string;
  amountMillions: number;
  isPending: boolean;
}

export interface InvoiceTrendBucket {
  label: string;
  count: number;
  amountMillions: number;
}

export interface DashboardTodayEvent {
  id: string;
  title: string;
  status: ScheduleStatus;
  priority: Priority;
  projectId: string | null;
  projectName: string | null;
  projectCode: string | null;
  startTimeLabel: string | null;
  endTimeLabel: string | null;
  startMinutes: number | null;
  endMinutes: number | null;
  hasConflict: boolean;
  assignees: { id: string; name: string }[];
}

export interface DashboardUrgentTask {
  id: string;
  title: string;
  priority: Priority;
  projectId: string;
  projectName: string;
  projectCode: string;
  statusName: string;
  statusColor: string;
  deadlineJalali: string | null;
  isOverdue: boolean;
}

export interface DashboardActivityLog {
  id: string;
  entityType: EntityType;
  entityId: string;
  action: string;
  description: string;
  oldData?: unknown;
  newData?: unknown;
  createdAt: string;
  actor: { fullName: string } | null;
}

export interface DashboardPayload {
  range: DashboardRange;
  selectedProjectId: string | null;
  todayLabel: string;
  todayJalali: string;
  threeDaysJalali: string;
  generatedAtIso: string;
  inProgressStatusId: string;
  counts: {
    openTaskCount: number;
    inProgressTaskCount: number;
    completedInRangeCount: number;
    overdueTaskCount: number;
    approachingDeadlineCount: number;
    todayEventCount: number;
    engagedTodayCount: number;
    conflictTodayCount: number;
    activeProjectCount: number;
    totalProjectCount: number;
    inRepairEquipmentCount: number;
    waitingPartsEquipmentCount: number;
    readyEquipmentCount: number;
    totalEquipmentCount: number;
    pendingInvoiceCount: number;
    pendingInvoiceAmount: string;
    totalInvoiceAmountInRange: string;
    healthScore: number;
  };
  liveAlerts: DashboardAlert[];
  pipelineStations: PipelineStationMetric[];
  projectHealth: ProjectHealthItem[];
  taskVelocity: TaskVelocityPoint[];
  taskStatusBreakdown: {
    id: string;
    name: string;
    color: string;
    isCompleted: boolean;
    count: number;
  }[];
  taskPriorityBreakdown: {
    priority: Priority;
    label: string;
    count: number;
  }[];
  teamCapacity: {
    summary: {
      totalEmployees: number;
      overloadedCount: number;
      conflictStaffCount: number;
      avgUtilization: number;
      totalCapacityHours: number;
      totalScheduledHours: number;
    };
    members: TeamMemberCapacityItem[];
  };
  equipmentFunnel: EquipmentFunnelStage[];
  recentMovementsCount: number;
  invoicePipeline: {
    byStatus: InvoiceStageMetric[];
    trend: InvoiceTrendBucket[];
    totalAmount: string;
    pendingAmount: string;
    handedAmount: string;
  };
  todayEvents: DashboardTodayEvent[];
  urgentTasks: DashboardUrgentTask[];
  recentLogs: DashboardActivityLog[];
}

const EQUIPMENT_PIPELINE_ORDER: EquipmentStatus[] = [
  "REGISTERED",
  "PENDING_INSPECTION",
  "IN_REPAIR",
  "WAITING_PARTS",
  "READY_FOR_DELIVERY",
  "DELIVERED",
  "RETURNED",
];

const INVOICE_PIPELINE_ORDER: InvoiceStatus[] = [
  "INITIAL",
  "PENDING_REVIEW",
  "APPROVED",
  "WAITING_COMMERCE",
  "HANDED_TO_COMMERCE",
  "WAITING_ACCOUNTING",
  "HANDED_TO_ACCOUNTING",
  "NEEDS_CORRECTION",
];

const PENDING_INVOICE_STATUSES = new Set<InvoiceStatus>([
  "INITIAL",
  "PENDING_REVIEW",
  "APPROVED",
  "WAITING_COMMERCE",
  "WAITING_ACCOUNTING",
  "NEEDS_CORRECTION",
]);

const HANDED_INVOICE_STATUSES = new Set<InvoiceStatus>([
  "HANDED_TO_COMMERCE",
  "HANDED_TO_ACCOUNTING",
]);

function clampScore(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function toTehranMinutes(date: Date): number {
  const parts = getTehranWallParts(date);
  return parts.hour * 60 + parts.minute;
}

function formatTehranClockAscii(date: Date): string {
  const parts = getTehranWallParts(date);
  return `${String(parts.hour).padStart(2, "0")}:${String(parts.minute).padStart(2, "0")}`;
}

export async function getDashboardData(
  options: DashboardFilterOptions = {}
): Promise<DashboardPayload> {
  const range: DashboardRange =
    options.range === "7d" || options.range === "90d" ? options.range : "30d";
  const rangeDays = range === "7d" ? 7 : range === "90d" ? 90 : 30;
  const selectedProjectId = options.projectId?.trim() || null;

  const now = new Date();
  const { start: todayStart, end: todayEnd } = getTehranDayBounds(now);
  const { start: rangeStart } = getTehranDayBounds(
    addTehranDays(now, -(rangeDays - 1))
  );
  const { end: deadlineSoonEnd } = getTehranDayBounds(addTehranDays(now, 3));

  const todayJalali = formatJalaliAscii(todayStart);
  const threeDaysJalali = formatJalaliAscii(deadlineSoonEnd);
  const todayLabel = formatJalaliWeekday(now);

  const taskProjectFilter = selectedProjectId ? { projectId: selectedProjectId } : {};
  const optionalProjectFilter = selectedProjectId
    ? { projectId: selectedProjectId }
    : {};

  const [
    inProgressStatus,
    taskStatuses,
    allTasks,
    todayEventsRaw,
    allProjects,
    allEquipment,
    recentMovementsCount,
    allInvoices,
    recentLogsRaw,
    capacityMatrix,
  ] = await Promise.all([
    db.taskStatus.findUnique({
      where: { slug: "IN_PROGRESS" },
      select: { id: true },
    }),
    db.taskStatus.findMany({
      orderBy: { sortOrder: "asc" },
      select: { id: true, name: true, color: true, isCompleted: true },
    }),
    db.task.findMany({
      where: { archivedAt: null, ...taskProjectFilter },
      select: {
        id: true,
        title: true,
        projectId: true,
        statusId: true,
        priority: true,
        deadline: true,
        completedAt: true,
        createdAt: true,
        project: { select: { id: true, code: true, name: true } },
        status: {
          select: { id: true, name: true, color: true, isCompleted: true },
        },
      },
    }),
    db.scheduleEvent.findMany({
      where: {
        archivedAt: null,
        status: { not: "CANCELLED" },
        eventDate: { gte: todayStart, lte: todayEnd },
        ...optionalProjectFilter,
      },
      orderBy: [{ startAt: "asc" }, { createdAt: "asc" }],
      include: {
        project: { select: { id: true, code: true, name: true } },
        assignees: {
          include: {
            employee: { select: { id: true, firstName: true, lastName: true } },
          },
        },
      },
    }),
    db.project.findMany({
      where: { archivedAt: null, status: { not: "ARCHIVED" } },
      orderBy: [{ status: "asc" }, { priority: "asc" }, { createdAt: "desc" }],
      select: {
        id: true,
        code: true,
        name: true,
        clientName: true,
        status: true,
        priority: true,
        tasks: {
          where: { archivedAt: null },
          select: {
            id: true,
            statusId: true,
            deadline: true,
            status: { select: { isCompleted: true } },
          },
        },
        scheduleEvents: {
          where: {
            archivedAt: null,
            status: { not: "CANCELLED" },
            eventDate: { gte: todayStart, lte: todayEnd },
          },
          select: { id: true },
        },
        equipment: {
          where: { archivedAt: null },
          select: { id: true, status: true },
        },
        invoices: {
          where: { archivedAt: null },
          select: { id: true, status: true, amount: true },
        },
      },
    }),
    db.equipment.findMany({
      where: { archivedAt: null, ...optionalProjectFilter },
      select: {
        id: true,
        status: true,
        quantity: true,
      },
    }),
    db.equipmentMovement.count({
      where: {
        createdAt: { gte: rangeStart, lte: todayEnd },
        ...(selectedProjectId
          ? { equipment: { projectId: selectedProjectId } }
          : {}),
      },
    }),
    db.invoice.findMany({
      where: { archivedAt: null, ...optionalProjectFilter },
      select: {
        id: true,
        status: true,
        amount: true,
        receivedAt: true,
      },
    }),
    db.activityLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 8,
      include: { actor: { select: { fullName: true } } },
    }),
    getWeeklyCapacityMatrix(),
  ]);

  const inProgressStatusId = inProgressStatus?.id ?? "";

  // Task KPIs and breakdowns
  let openTaskCount = 0;
  let inProgressTaskCount = 0;
  let completedInRangeCount = 0;
  let overdueTaskCount = 0;
  let approachingDeadlineCount = 0;

  const statusCountMap = new Map<string, number>();
  const priorityCountMap = new Map<Priority, number>([
    ["URGENT", 0],
    ["HIGH", 0],
    ["MEDIUM", 0],
    ["LOW", 0],
  ]);

  for (const t of allTasks) {
    statusCountMap.set(t.statusId, (statusCountMap.get(t.statusId) ?? 0) + 1);
    if (!t.status.isCompleted) {
      openTaskCount += 1;
      priorityCountMap.set(
        t.priority,
        (priorityCountMap.get(t.priority) ?? 0) + 1
      );
      if (t.statusId === inProgressStatusId) {
        inProgressTaskCount += 1;
      }
      if (t.deadline && t.deadline < todayStart) {
        overdueTaskCount += 1;
      } else if (
        t.deadline &&
        t.deadline >= todayStart &&
        t.deadline <= deadlineSoonEnd
      ) {
        approachingDeadlineCount += 1;
      }
    } else if (
      t.completedAt &&
      t.completedAt >= rangeStart &&
      t.completedAt <= todayEnd
    ) {
      completedInRangeCount += 1;
    }
  }

  // Task Velocity time series across selected range
  const bucketCount = range === "7d" ? 7 : range === "30d" ? 15 : 18;
  const stepDays = range === "7d" ? 1 : range === "30d" ? 2 : 5;
  const velocityBuckets: {
    startMs: number;
    endMs: number;
    dateKey: string;
    label: string;
    created: number;
    completed: number;
  }[] = [];

  for (let i = bucketCount - 1; i >= 0; i--) {
    const bucketEndDay = addTehranDays(now, -(i * stepDays));
    const bucketStartDay = addTehranDays(bucketEndDay, -(stepDays - 1));
    const { start } = getTehranDayBounds(bucketStartDay);
    const { end } = getTehranDayBounds(bucketEndDay);
    velocityBuckets.push({
      startMs: start.getTime(),
      endMs: end.getTime(),
      dateKey: formatJalaliAscii(bucketEndDay),
      label: formatJalaliDate(bucketEndDay, "MM/dd"),
      created: 0,
      completed: 0,
    });
  }

  for (const t of allTasks) {
    const createdMs = t.createdAt.getTime();
    for (const b of velocityBuckets) {
      if (createdMs >= b.startMs && createdMs <= b.endMs) {
        b.created += 1;
        break;
      }
    }
    if (t.completedAt) {
      const compMs = t.completedAt.getTime();
      for (const b of velocityBuckets) {
        if (compMs >= b.startMs && compMs <= b.endMs) {
          b.completed += 1;
          break;
        }
      }
    }
  }

  const taskVelocity: TaskVelocityPoint[] = velocityBuckets.map((b) => ({
    dateKey: b.dateKey,
    label: b.label,
    created: b.created,
    completed: b.completed,
  }));

  const taskStatusBreakdown = taskStatuses.map((s) => ({
    id: s.id,
    name: s.name,
    color: s.color,
    isCompleted: s.isCompleted,
    count: statusCountMap.get(s.id) ?? 0,
  }));

  const taskPriorityBreakdown = (["URGENT", "HIGH", "MEDIUM", "LOW"] as Priority[]).map(
    (p) => ({
      priority: p,
      label: PRIORITY_LABELS[p].label,
      count: priorityCountMap.get(p) ?? 0,
    })
  );

  // Today's events & conflicts
  const engagedEmployeeIds = new Set<string>();
  for (const ev of todayEventsRaw) {
    for (const a of ev.assignees) {
      engagedEmployeeIds.add(a.employeeId);
    }
  }

  const timedToday = todayEventsRaw.filter(
    (e): e is typeof e & { startAt: Date; endAt: Date } =>
      e.startAt !== null && e.endAt !== null
  );
  const conflictingEventIds = new Set<string>();
  for (const ev of timedToday) {
    const conflicts = findConflictsInMemory(
      {
        excludeEventId: ev.id,
        startAt: ev.startAt,
        endAt: ev.endAt,
        employeeIds: ev.assignees.map((a) => a.employeeId),
      },
      timedToday
    );
    if (conflicts.length > 0) {
      conflictingEventIds.add(ev.id);
      for (const c of conflicts) conflictingEventIds.add(c.conflictingEventId);
    }
  }

  const todayEvents: DashboardTodayEvent[] = todayEventsRaw.map((ev) => ({
    id: ev.id,
    title: ev.title,
    status: ev.status,
    priority: ev.priority,
    projectId: ev.project?.id ?? null,
    projectName: ev.project?.name ?? null,
    projectCode: ev.project?.code ?? null,
    startTimeLabel: ev.startAt ? formatTehranClockAscii(ev.startAt) : null,
    endTimeLabel: ev.endAt ? formatTehranClockAscii(ev.endAt) : null,
    startMinutes: ev.startAt ? toTehranMinutes(ev.startAt) : null,
    endMinutes: ev.endAt ? toTehranMinutes(ev.endAt) : null,
    hasConflict: conflictingEventIds.has(ev.id),
    assignees: ev.assignees.map((a) => ({
      id: a.employee.id,
      name: `${a.employee.firstName} ${a.employee.lastName}`,
    })),
  }));

  // Urgent tasks
  const priorityOrder: Record<Priority, number> = {
    URGENT: 0,
    HIGH: 1,
    MEDIUM: 2,
    LOW: 3,
  };
  const urgentTasks: DashboardUrgentTask[] = allTasks
    .filter(
      (t) =>
        !t.status.isCompleted &&
        (t.priority === "URGENT" ||
          (t.deadline !== null && t.deadline <= deadlineSoonEnd))
    )
    .sort((a, b) => {
      const aTime = a.deadline ? a.deadline.getTime() : Number.MAX_SAFE_INTEGER;
      const bTime = b.deadline ? b.deadline.getTime() : Number.MAX_SAFE_INTEGER;
      if (aTime !== bTime) return aTime - bTime;
      return priorityOrder[a.priority] - priorityOrder[b.priority];
    })
    .slice(0, 10)
    .map((t) => ({
      id: t.id,
      title: t.title,
      priority: t.priority,
      projectId: t.project.id,
      projectName: t.project.name,
      projectCode: t.project.code,
      statusName: t.status.name,
      statusColor: t.status.color,
      deadlineJalali: t.deadline ? formatJalaliDate(t.deadline) : null,
      isOverdue: Boolean(t.deadline && t.deadline < todayStart),
    }));

  // Equipment funnel
  const eqCountMap = new Map<EquipmentStatus, { count: number; qty: number }>();
  for (const eq of allEquipment) {
    const prev = eqCountMap.get(eq.status) ?? { count: 0, qty: 0 };
    prev.count += 1;
    prev.qty += eq.quantity;
    eqCountMap.set(eq.status, prev);
  }

  const inRepairEquipmentCount = eqCountMap.get("IN_REPAIR")?.count ?? 0;
  const waitingPartsEquipmentCount = eqCountMap.get("WAITING_PARTS")?.count ?? 0;
  const readyEquipmentCount = eqCountMap.get("READY_FOR_DELIVERY")?.count ?? 0;

  const equipmentFunnel: EquipmentFunnelStage[] = EQUIPMENT_PIPELINE_ORDER.map(
    (status) => {
      const stats = eqCountMap.get(status) ?? { count: 0, qty: 0 };
      return {
        status,
        label: EQUIPMENT_STATUS_LABELS[status].label,
        count: stats.count,
        quantitySum: stats.qty,
        isBottleneck: status === "IN_REPAIR" || status === "WAITING_PARTS",
      };
    }
  );

  // Invoices financial pipeline & trend
  const invCountMap = new Map<InvoiceStatus, { count: number; amount: bigint }>();
  let totalInvoiceAmount = 0n;
  let pendingInvoiceAmount = 0n;
  let handedInvoiceAmount = 0n;
  let totalInvoiceAmountInRange = 0n;
  let pendingInvoiceCount = 0;
  let needsCorrectionCount = 0;

  for (const inv of allInvoices) {
    const prev = invCountMap.get(inv.status) ?? { count: 0, amount: 0n };
    prev.count += 1;
    prev.amount += inv.amount;
    invCountMap.set(inv.status, prev);

    if (inv.status !== "ARCHIVED") {
      totalInvoiceAmount += inv.amount;
      if (PENDING_INVOICE_STATUSES.has(inv.status)) {
        pendingInvoiceAmount += inv.amount;
      }
      if (HANDED_INVOICE_STATUSES.has(inv.status)) {
        handedInvoiceAmount += inv.amount;
      }
    }
    if (
      inv.status === "APPROVED" ||
      inv.status === "WAITING_COMMERCE" ||
      inv.status === "WAITING_ACCOUNTING"
    ) {
      pendingInvoiceCount += 1;
    }
    if (inv.status === "NEEDS_CORRECTION") {
      needsCorrectionCount += 1;
    }
    if (inv.receivedAt >= rangeStart && inv.receivedAt <= todayEnd) {
      totalInvoiceAmountInRange += inv.amount;
    }
  }

  const byStatus: InvoiceStageMetric[] = INVOICE_PIPELINE_ORDER.map((status) => {
    const stats = invCountMap.get(status) ?? { count: 0, amount: 0n };
    return {
      status,
      label: INVOICE_STATUS_LABELS[status].label,
      count: stats.count,
      amount: stats.amount.toString(),
      amountMillions: Math.round((Number(stats.amount) / 1_000_000) * 10) / 10,
      isPending: PENDING_INVOICE_STATUSES.has(status),
    };
  });

  const invoiceBucketsCount = range === "7d" ? 7 : range === "30d" ? 6 : 9;
  const invoiceStepDays = range === "7d" ? 1 : range === "30d" ? 5 : 10;
  const invTrendBuckets: {
    startMs: number;
    endMs: number;
    label: string;
    count: number;
    amount: bigint;
  }[] = [];

  for (let i = invoiceBucketsCount - 1; i >= 0; i--) {
    const endDay = addTehranDays(now, -(i * invoiceStepDays));
    const startDay = addTehranDays(endDay, -(invoiceStepDays - 1));
    const { start } = getTehranDayBounds(startDay);
    const { end } = getTehranDayBounds(endDay);
    invTrendBuckets.push({
      startMs: start.getTime(),
      endMs: end.getTime(),
      label: formatJalaliDate(endDay, "MM/dd"),
      count: 0,
      amount: 0n,
    });
  }

  for (const inv of allInvoices) {
    const ms = inv.receivedAt.getTime();
    for (const b of invTrendBuckets) {
      if (ms >= b.startMs && ms <= b.endMs) {
        b.count += 1;
        b.amount += inv.amount;
        break;
      }
    }
  }

  const invoiceTrend: InvoiceTrendBucket[] = invTrendBuckets.map((b) => ({
    label: b.label,
    count: b.count,
    amountMillions: Math.round((Number(b.amount) / 1_000_000) * 10) / 10,
  }));

  // Project Health Matrix (for 3D Isometric Towers + Matrix)
  const projectHealth: ProjectHealthItem[] = allProjects.map((p) => {
    const totalTasks = p.tasks.length;
    let completedTasks = 0;
    let inProgressTasks = 0;
    let overdueTasks = 0;
    for (const t of p.tasks) {
      if (t.status.isCompleted) {
        completedTasks += 1;
      } else {
        if (t.statusId === inProgressStatusId) inProgressTasks += 1;
        if (t.deadline && t.deadline < todayStart) overdueTasks += 1;
      }
    }
    const openTasks = totalTasks - completedTasks;
    const completionRate =
      totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

    let inRepairEq = 0;
    for (const eq of p.equipment) {
      if (eq.status === "IN_REPAIR" || eq.status === "WAITING_PARTS") {
        inRepairEq += 1;
      }
    }

    let pendingInv = 0;
    let invTotal = 0n;
    for (const inv of p.invoices) {
      if (inv.status !== "ARCHIVED") invTotal += inv.amount;
      if (PENDING_INVOICE_STATUSES.has(inv.status)) pendingInv += 1;
    }

    const overdueRatio = openTasks > 0 ? overdueTasks / openTasks : 0;
    const repairPenalty = inRepairEq * 5;
    const projectScore = clampScore(
      100 - overdueRatio * 55 - Math.min(25, overdueTasks * 6) - repairPenalty
    );

    return {
      id: p.id,
      code: p.code,
      name: p.name,
      clientName: p.clientName,
      status: p.status,
      priority: p.priority,
      totalTasks,
      completedTasks,
      inProgressTasks,
      openTasks,
      overdueTasks,
      completionRate,
      todayEventsCount: p.scheduleEvents.length,
      equipmentCount: p.equipment.length,
      inRepairEquipmentCount: inRepairEq,
      invoiceCount: p.invoices.length,
      pendingInvoiceCount: pendingInv,
      invoiceTotalAmount: invTotal.toString(),
      healthScore: projectScore,
    };
  });

  const activeProjectCount = allProjects.filter(
    (p) => p.status === "ACTIVE"
  ).length;

  // Team Capacity summary
  const teamMembers: TeamMemberCapacityItem[] = capacityMatrix.rows.map((r) => ({
    id: r.employee.id,
    name: `${r.employee.firstName} ${r.employee.lastName}`,
    jobTitle: r.employee.jobTitle,
    utilizationPercent: r.utilizationPercent,
    scheduledHours: Math.round((r.weeklyScheduledMinutes / 60) * 10) / 10,
    capacityHours: Math.round((r.weeklyCapacityMinutes / 60) * 10) / 10,
    openTasksCount: r.openTasksCount,
    todayEventsCount: r.todayEventsCount,
    conflictDaysCount: r.conflictDaysCount,
  }));

  const totalCapacityHours =
    Math.round(teamMembers.reduce((s, m) => s + m.capacityHours, 0) * 10) / 10;
  const totalScheduledHours =
    Math.round(teamMembers.reduce((s, m) => s + m.scheduledHours, 0) * 10) / 10;
  const avgUtilization =
    teamMembers.length > 0
      ? Math.round(
          teamMembers.reduce((s, m) => s + m.utilizationPercent, 0) /
            teamMembers.length
        )
      : 0;

  // Overall Health Score + 4 Operations Pipeline Stations
  const taskHealth = clampScore(
    100 - (openTaskCount > 0 ? (overdueTaskCount / openTaskCount) * 65 : 0)
  );
  const scheduleHealth = clampScore(
    100 - conflictingEventIds.size * 20
  );
  const activeEqCount = allEquipment.filter(
    (e) => e.status !== "DELIVERED" && e.status !== "CANCELLED"
  ).length;
  const eqBottleneck = inRepairEquipmentCount + waitingPartsEquipmentCount;
  const equipmentHealth = clampScore(
    100 - (activeEqCount > 0 ? (eqBottleneck / activeEqCount) * 55 : 0)
  );
  const activeInvCount = allInvoices.filter((i) => i.status !== "ARCHIVED").length;
  const invBottleneck = pendingInvoiceCount + needsCorrectionCount;
  const invoiceHealth = clampScore(
    100 - (activeInvCount > 0 ? (invBottleneck / activeInvCount) * 50 : 0)
  );

  const healthScore = clampScore(
    (taskHealth * 0.35 +
      scheduleHealth * 0.25 +
      equipmentHealth * 0.2 +
      invoiceHealth * 0.2)
  );

  const pipelineStations: PipelineStationMetric[] = [
    {
      key: "tasks",
      label: "وظایف و تسک‌ها",
      subtitle: `${openTaskCount} باز • ${inProgressTaskCount} در جریان`,
      total: openTaskCount,
      bottleneckCount: overdueTaskCount,
      bottleneckLabel: `${overdueTaskCount} عقب‌افتاده`,
      healthScore: taskHealth,
      href: "/tasks",
      accentHex: "#3b82f6",
    },
    {
      key: "schedule",
      label: "برنامه امروز",
      subtitle: `${todayEventsRaw.length} رویداد • ${engagedEmployeeIds.size} نیرو`,
      total: todayEventsRaw.length,
      bottleneckCount: conflictingEventIds.size,
      bottleneckLabel: `${conflictingEventIds.size} تداخل زمانی`,
      healthScore: scheduleHealth,
      href: "/daily",
      accentHex: "#06b6d4",
    },
    {
      key: "equipment",
      label: "تجهیزات و تعمیرات",
      subtitle: `${activeEqCount} در چرخه • ${readyEquipmentCount} آماده تحویل`,
      total: activeEqCount,
      bottleneckCount: eqBottleneck,
      bottleneckLabel: `${eqBottleneck} تعمیر/منتظر قطعه`,
      healthScore: equipmentHealth,
      href: "/equipment",
      accentHex: "#f59e0b",
    },
    {
      key: "invoices",
      label: "فاکتورها و مالی",
      subtitle: `${activeInvCount} فاکتور فعال`,
      total: activeInvCount,
      bottleneckCount: invBottleneck,
      bottleneckLabel: `${invBottleneck} در انتظار اقدام`,
      healthScore: invoiceHealth,
      href: "/invoices",
      accentHex: "#10b981",
    },
  ];

  // Live Operational Alerts
  const liveAlerts: DashboardAlert[] = [];
  if (conflictingEventIds.size > 0) {
    liveAlerts.push({
      id: "conflicts",
      severity: "critical",
      text: `${conflictingEventIds.size} برنامه دارای تداخل زمانی در امروز`,
      href: "/daily",
    });
  }
  if (overdueTaskCount > 0) {
    liveAlerts.push({
      id: "overdue",
      severity: "critical",
      text: `${overdueTaskCount} تسک عقب‌افتاده از سررسید`,
      href: "/tasks?overdue=1",
    });
  }
  if (approachingDeadlineCount > 0) {
    liveAlerts.push({
      id: "deadline-soon",
      severity: "warning",
      text: `${approachingDeadlineCount} تسک نزدیک به سررسید (تا ۳ روز آینده)`,
      href: `/tasks?deadlineFrom=${todayJalali}&deadlineTo=${threeDaysJalali}`,
    });
  }
  if (waitingPartsEquipmentCount > 0) {
    liveAlerts.push({
      id: "waiting-parts",
      severity: "warning",
      text: `${waitingPartsEquipmentCount} تجهیز در انتظار تأمین قطعه`,
      href: "/equipment?status=WAITING_PARTS",
    });
  }
  if (readyEquipmentCount > 0) {
    liveAlerts.push({
      id: "ready-eq",
      severity: "success",
      text: `${readyEquipmentCount} تجهیز آماده تحویل به کارفرما`,
      href: "/equipment?status=READY_FOR_DELIVERY",
    });
  }
  if (pendingInvoiceCount > 0) {
    liveAlerts.push({
      id: "pending-inv",
      severity: "info",
      text: `${pendingInvoiceCount} فاکتور در انتظار بررسی یا تحویل`,
      href: "/invoices",
    });
  }

  const recentLogs: DashboardActivityLog[] = recentLogsRaw.map((l) => ({
    id: l.id,
    entityType: l.entityType,
    entityId: l.entityId,
    action: l.action,
    description: l.description,
    oldData: l.oldData,
    newData: l.newData,
    createdAt: l.createdAt.toISOString(),
    actor: l.actor,
  }));

  return {
    range,
    selectedProjectId,
    todayLabel,
    todayJalali,
    threeDaysJalali,
    generatedAtIso: now.toISOString(),
    inProgressStatusId,
    counts: {
      openTaskCount,
      inProgressTaskCount,
      completedInRangeCount,
      overdueTaskCount,
      approachingDeadlineCount,
      todayEventCount: todayEventsRaw.length,
      engagedTodayCount: engagedEmployeeIds.size,
      conflictTodayCount: conflictingEventIds.size,
      activeProjectCount,
      totalProjectCount: allProjects.length,
      inRepairEquipmentCount,
      waitingPartsEquipmentCount,
      readyEquipmentCount,
      totalEquipmentCount: allEquipment.length,
      pendingInvoiceCount,
      pendingInvoiceAmount: pendingInvoiceAmount.toString(),
      totalInvoiceAmountInRange: totalInvoiceAmountInRange.toString(),
      healthScore,
    },
    liveAlerts,
    pipelineStations,
    projectHealth,
    taskVelocity,
    taskStatusBreakdown,
    taskPriorityBreakdown,
    teamCapacity: {
      summary: {
        totalEmployees: teamMembers.length,
        overloadedCount: teamMembers.filter((m) => m.utilizationPercent > 100)
          .length,
        conflictStaffCount: teamMembers.filter((m) => m.conflictDaysCount > 0)
          .length,
        avgUtilization,
        totalCapacityHours,
        totalScheduledHours,
      },
      members: teamMembers,
    },
    equipmentFunnel,
    recentMovementsCount,
    invoicePipeline: {
      byStatus,
      trend: invoiceTrend,
      totalAmount: totalInvoiceAmount.toString(),
      pendingAmount: pendingInvoiceAmount.toString(),
      handedAmount: handedInvoiceAmount.toString(),
    },
    todayEvents,
    urgentTasks,
    recentLogs,
  };
}
