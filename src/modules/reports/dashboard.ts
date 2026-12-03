import { db } from "@/lib/db";
import {
  addTehranDays,
  formatJalaliAscii,
  getTehranDayBounds,
} from "@/lib/jalali";
import { findConflictsInMemory } from "@/modules/capacity/overlap";

export async function getDashboardData() {
  const now = new Date();
  const { start: todayStart, end: todayEnd } = getTehranDayBounds(now);
  const { end: deadlineSoonEnd } = getTehranDayBounds(addTehranDays(now, 3));

  const todayJalali = formatJalaliAscii(todayStart);
  const threeDaysJalali = formatJalaliAscii(deadlineSoonEnd);

  const [
    openTaskCount,
    inProgressStatus,
    overdueTaskCount,
    approachingDeadlineCount,
    todayEvents,
    activeProjectCount,
    inRepairEquipmentCount,
    readyEquipmentCount,
    pendingInvoiceCount,
    urgentTasks,
    projectStatusGroups,
    equipmentStatusGroups,
    invoiceStatusGroups,
    recentLogs,
  ] = await Promise.all([
    db.task.count({
      where: { archivedAt: null, status: { isCompleted: false } },
    }),
    db.taskStatus.findUnique({
      where: { slug: "IN_PROGRESS" },
      select: { id: true },
    }),
    db.task.count({
      where: {
        archivedAt: null,
        status: { isCompleted: false },
        deadline: { lt: todayStart },
      },
    }),
    db.task.count({
      where: {
        archivedAt: null,
        status: { isCompleted: false },
        deadline: { gte: todayStart, lte: deadlineSoonEnd },
      },
    }),
    db.scheduleEvent.findMany({
      where: {
        archivedAt: null,
        status: { not: "CANCELLED" },
        eventDate: { gte: todayStart, lte: todayEnd },
      },
      orderBy: [{ startAt: "asc" }, { createdAt: "asc" }],
      include: {
        project: { select: { code: true, name: true } },
        assignees: {
          include: {
            employee: { select: { id: true, firstName: true, lastName: true } },
          },
        },
      },
    }),
    db.project.count({
      where: { archivedAt: null, status: "ACTIVE" },
    }),
    db.equipment.count({
      where: { archivedAt: null, status: "IN_REPAIR" },
    }),
    db.equipment.count({
      where: { archivedAt: null, status: "READY_FOR_DELIVERY" },
    }),
    db.invoice.count({
      where: {
        archivedAt: null,
        status: {
          in: ["APPROVED", "WAITING_COMMERCE", "WAITING_ACCOUNTING"],
        },
      },
    }),
    db.task.findMany({
      where: {
        archivedAt: null,
        status: { isCompleted: false },
        OR: [
          { priority: "URGENT" },
          { deadline: { lte: deadlineSoonEnd } },
        ],
      },
      orderBy: [{ deadline: "asc" }, { priority: "asc" }],
      take: 8,
      include: {
        project: { select: { code: true, name: true } },
        status: { select: { name: true, color: true } },
      },
    }),
    db.project.groupBy({
      by: ["status"],
      where: { archivedAt: null },
      _count: { _all: true },
    }),
    db.equipment.groupBy({
      by: ["status"],
      where: { archivedAt: null },
      _count: { _all: true },
    }),
    db.invoice.groupBy({
      by: ["status"],
      where: { archivedAt: null },
      _count: { _all: true },
      _sum: { amount: true },
    }),
    db.activityLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 8,
      include: { actor: { select: { fullName: true } } },
    }),
  ]);

  const inProgressTaskCount = inProgressStatus
    ? await db.task.count({
        where: { archivedAt: null, statusId: inProgressStatus.id },
      })
    : 0;

  // Unique employees involved in today's schedule events
  const engagedEmployeeIds = new Set<string>();
  for (const ev of todayEvents) {
    for (const a of ev.assignees) {
      engagedEmployeeIds.add(a.employeeId);
    }
  }

  // Conflicts among today's timed events
  const timedToday = todayEvents.filter(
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

  return {
    todayJalali,
    threeDaysJalali,
    todayStart,
    inProgressStatusId: inProgressStatus?.id ?? "",
    counts: {
      openTaskCount,
      inProgressTaskCount,
      overdueTaskCount,
      approachingDeadlineCount,
      todayEventCount: todayEvents.length,
      engagedTodayCount: engagedEmployeeIds.size,
      conflictTodayCount: conflictingEventIds.size,
      activeProjectCount,
      inRepairEquipmentCount,
      readyEquipmentCount,
      pendingInvoiceCount,
    },
    todayEvents,
    conflictingEventIds,
    urgentTasks,
    projectStatusGroups,
    equipmentStatusGroups,
    invoiceStatusGroups,
    recentLogs,
  };
}
