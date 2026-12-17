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
  SCHEDULE_STATUS_LABELS,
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
  key: "schedule_all" | "schedule" | "equipment" | "invoices";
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
  totalEvents: number;
  completedEvents: number;
  inProgressEvents: number;
  openEvents: number;
  overdueEvents: number;
  completionRate: number;
  todayEventsCount: number;
  equipmentCount: number;
  inRepairEquipmentCount: number;
  invoiceCount: number;
  pendingInvoiceCount: number;
  invoiceTotalAmount: string;
  healthScore: number;
}

export interface ScheduleVelocityPoint {
  dateKey: string;
  label: string;
  scheduled: number;
  completed: number;
}

export interface TeamMemberCapacityItem {
  id: string;
  name: string;
  jobTitle: string | null;
  utilizationPercent: number;
  scheduledHours: number;
  capacityHours: number;
  openEventsCount: number;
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

export interface DashboardUrgentEvent {
  id: string;
  title: string;
  priority: Priority;
  projectId: string | null;
  projectName: string | null;
  projectCode: string | null;
  status: ScheduleStatus;
  statusName: string;
  statusColor: string;
  eventDateJalali: string;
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
  counts: {
    openEventCount: number;
    inProgressEventCount: number;
    completedInRangeCount: number;
    overdueEventCount: number;
    approachingEventCount: number;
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
  scheduleVelocity: ScheduleVelocityPoint[];
  scheduleStatusBreakdown: {
    status: ScheduleStatus;
    name: string;
    color: string;
    isCompleted: boolean;
    count: number;
  }[];
  schedulePriorityBreakdown: {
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
  urgentEvents: DashboardUrgentEvent[];
  recentLogs: DashboardActivityLog[];
}

const SCHEDULE_STATUS_ORDER: {
  status: ScheduleStatus;
  color: string;
  isCompleted: boolean;
}[] = [
  { status: "PLANNED", color: "#3b82f6", isCompleted: false },
  { status: "IN_PROGRESS", color: "#f59e0b", isCompleted: false },
  { status: "COMPLETED", color: "#10b981", isCompleted: true },
  { status: "CANCELLED", color: "#94a3b8", isCompleted: false },
];

const SCHEDULE_STATUS_COLOR_MAP: Record<ScheduleStatus, string> = {
  PLANNED: "#3b82f6",
  IN_PROGRESS: "#f59e0b",
  COMPLETED: "#10b981",
  CANCELLED: "#94a3b8",
};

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

  const optionalProjectFilter = selectedProjectId
    ? { projectId: selectedProjectId }
    : {};

  const [
    allEvents,
    todayEventsRaw,
    allProjects,
    allEquipment,
    recentMovementsCount,
    allInvoices,
    recentLogsRaw,
    capacityMatrix,
  ] = await Promise.all([
    db.scheduleEvent.findMany({
      where: { archivedAt: null, ...optionalProjectFilter },
      select: {
        id: true,
        title: true,
        status: true,
        priority: true,
        eventDate: true,
        projectId: true,
        project: { select: { id: true, code: true, name: true } },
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
        scheduleEvents: {
          where: {
            archivedAt: null,
            status: { not: "CANCELLED" },
          },
          select: {
            id: true,
            status: true,
            eventDate: true,
          },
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

  // ScheduleEvent KPIs and breakdowns
  let openEventCount = 0;
  let inProgressEventCount = 0;
  let completedInRangeCount = 0;
  let overdueEventCount = 0;
  let approachingEventCount = 0;

  const statusCountMap = new Map<ScheduleStatus, number>();
  const priorityCountMap = new Map<Priority, number>([
    ["URGENT", 0],
    ["HIGH", 0],
    ["MEDIUM", 0],
    ["LOW", 0],
  ]);

  for (const ev of allEvents) {
    statusCountMap.set(ev.status, (statusCountMap.get(ev.status) ?? 0) + 1);

    if (ev.status === "PLANNED" || ev.status === "IN_PROGRESS") {
      openEventCount += 1;
      priorityCountMap.set(
        ev.priority,
        (priorityCountMap.get(ev.priority) ?? 0) + 1
      );
      if (ev.status === "IN_PROGRESS") {
        inProgressEventCount += 1;
      }
      if (ev.eventDate < todayStart) {
        overdueEventCount += 1;
      } else if (ev.eventDate >= todayStart && ev.eventDate <= deadlineSoonEnd) {
        approachingEventCount += 1;
      }
    } else if (
      ev.status === "COMPLETED" &&
      ev.eventDate >= rangeStart &&
      ev.eventDate <= todayEnd
    ) {
      completedInRangeCount += 1;
    }
  }

  // Schedule Velocity time series across selected range (by eventDate)
  const bucketCount = range === "7d" ? 7 : range === "30d" ? 15 : 18;
  const stepDays = range === "7d" ? 1 : range === "30d" ? 2 : 5;
  const velocityBuckets: {
    startMs: number;
    endMs: number;
    dateKey: string;
    label: string;
    scheduled: number;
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
      scheduled: 0,
      completed: 0,
    });
  }

  for (const ev of allEvents) {
    if (ev.status === "CANCELLED") continue;
    const evMs = ev.eventDate.getTime();
    for (const b of velocityBuckets) {
      if (evMs >= b.startMs && evMs <= b.endMs) {
        b.scheduled += 1;
        if (ev.status === "COMPLETED") {
          b.completed += 1;
        }
        break;
      }
    }
  }

  const scheduleVelocity: ScheduleVelocityPoint[] = velocityBuckets.map((b) => ({
    dateKey: b.dateKey,
    label: b.label,
    scheduled: b.scheduled,
    completed: b.completed,
  }));

  const scheduleStatusBreakdown = SCHEDULE_STATUS_ORDER.map((item) => ({
    status: item.status,
    name: SCHEDULE_STATUS_LABELS[item.status].label,
    color: item.color,
    isCompleted: item.isCompleted,
    count: statusCountMap.get(item.status) ?? 0,
  }));

  const schedulePriorityBreakdown = (
    ["URGENT", "HIGH", "MEDIUM", "LOW"] as Priority[]
  ).map((p) => ({
    priority: p,
    label: PRIORITY_LABELS[p].label,
    count: priorityCountMap.get(p) ?? 0,
  }));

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

  // Urgent / overdue / approaching ScheduleEvents
  const priorityOrder: Record<Priority, number> = {
    URGENT: 0,
    HIGH: 1,
    MEDIUM: 2,
    LOW: 3,
  };
  const urgentEvents: DashboardUrgentEvent[] = allEvents
    .filter(
      (ev) =>
        (ev.status === "PLANNED" || ev.status === "IN_PROGRESS") &&
        (ev.priority === "URGENT" || ev.eventDate <= deadlineSoonEnd)
    )
    .sort((a, b) => {
      const aTime = a.eventDate.getTime();
      const bTime = b.eventDate.getTime();
      if (aTime !== bTime) return aTime - bTime;
      return priorityOrder[a.priority] - priorityOrder[b.priority];
    })
    .slice(0, 10)
    .map((ev) => ({
      id: ev.id,
      title: ev.title,
      priority: ev.priority,
      projectId: ev.project?.id ?? null,
      projectName: ev.project?.name ?? null,
      projectCode: ev.project?.code ?? null,
      status: ev.status,
      statusName: SCHEDULE_STATUS_LABELS[ev.status].label,
      statusColor: SCHEDULE_STATUS_COLOR_MAP[ev.status],
      eventDateJalali: formatJalaliDate(ev.eventDate),
      isOverdue: ev.eventDate < todayStart,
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

  // Project Health Matrix (ScheduleEvent-centric, synced with 3D Isometric Towers)
  const projectHealth: ProjectHealthItem[] = allProjects.map((p) => {
    const totalEvents = p.scheduleEvents.length;
    let completedEvents = 0;
    let inProgressEvents = 0;
    let overdueEvents = 0;
    let todayCount = 0;

    for (const ev of p.scheduleEvents) {
      if (ev.eventDate >= todayStart && ev.eventDate <= todayEnd) {
        todayCount += 1;
      }
      if (ev.status === "COMPLETED") {
        completedEvents += 1;
      } else {
        if (ev.status === "IN_PROGRESS") inProgressEvents += 1;
        if (ev.eventDate < todayStart) overdueEvents += 1;
      }
    }
    const openEvents = totalEvents - completedEvents;
    const completionRate =
      totalEvents > 0 ? Math.round((completedEvents / totalEvents) * 100) : 0;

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

    const overdueRatio = openEvents > 0 ? overdueEvents / openEvents : 0;
    const repairPenalty = inRepairEq * 5;
    const projectScore = clampScore(
      100 - overdueRatio * 55 - Math.min(25, overdueEvents * 6) - repairPenalty
    );

    return {
      id: p.id,
      code: p.code,
      name: p.name,
      clientName: p.clientName,
      status: p.status,
      priority: p.priority,
      totalEvents,
      completedEvents,
      inProgressEvents,
      openEvents,
      overdueEvents,
      completionRate,
      todayEventsCount: todayCount,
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
    openEventsCount: r.openEventsCount,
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
  const schedulePipelineHealth = clampScore(
    100 - (openEventCount > 0 ? (overdueEventCount / openEventCount) * 65 : 0)
  );
  const scheduleTodayHealth = clampScore(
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
    schedulePipelineHealth * 0.35 +
      scheduleTodayHealth * 0.25 +
      equipmentHealth * 0.2 +
      invoiceHealth * 0.2
  );

  const pipelineStations: PipelineStationMetric[] = [
    {
      key: "schedule_all",
      label: "برنامه‌های اجرایی",
      subtitle: `${openEventCount} باز • ${inProgressEventCount} در حال اجرا`,
      total: openEventCount,
      bottleneckCount: overdueEventCount,
      bottleneckLabel: `${overdueEventCount} عقب‌افتاده`,
      healthScore: schedulePipelineHealth,
      href: "/calendar",
      accentHex: "#3b82f6",
    },
    {
      key: "schedule",
      label: "برنامه امروز",
      subtitle: `${todayEventsRaw.length} رویداد • ${engagedEmployeeIds.size} نیرو`,
      total: todayEventsRaw.length,
      bottleneckCount: conflictingEventIds.size,
      bottleneckLabel: `${conflictingEventIds.size} تداخل زمانی`,
      healthScore: scheduleTodayHealth,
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
  if (overdueEventCount > 0) {
    liveAlerts.push({
      id: "overdue",
      severity: "critical",
      text: `${overdueEventCount} برنامه اجرایی عقب‌افتاده از تاریخ اجرا`,
      href: "/calendar",
    });
  }
  if (approachingEventCount > 0) {
    liveAlerts.push({
      id: "deadline-soon",
      severity: "warning",
      text: `${approachingEventCount} برنامه اجرایی پیش‌رو در ۳ روز آینده`,
      href: "/calendar",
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
    counts: {
      openEventCount,
      inProgressEventCount,
      completedInRangeCount,
      overdueEventCount,
      approachingEventCount,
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
    scheduleVelocity,
    scheduleStatusBreakdown,
    schedulePriorityBreakdown,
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
    urgentEvents,
    recentLogs,
  };
}
