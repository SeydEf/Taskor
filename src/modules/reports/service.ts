import { db } from "@/lib/db";
import {
  addTehranDays,
  formatJalaliAscii,
  getTehranDayBounds,
  parseJalaliToUtc,
} from "@/lib/jalali";

export interface TimestampInterval {
  startMs: number;
  endMs: number;
}

/**
 * Merges overlapping UTC millisecond intervals to compute true occupied hours
 * across any date range without double-counting overlaps.
 */
export function mergeTimestampIntervals(
  intervals: TimestampInterval[]
): TimestampInterval[] {
  const valid = intervals
    .filter((i) => i.endMs > i.startMs)
    .sort((a, b) => a.startMs - b.startMs);
  if (valid.length === 0) return [];

  const merged: TimestampInterval[] = [{ ...valid[0] }];
  for (let i = 1; i < valid.length; i++) {
    const curr = valid[i];
    const last = merged[merged.length - 1];
    if (curr.startMs <= last.endMs) {
      last.endMs = Math.max(last.endMs, curr.endMs);
    } else {
      merged.push({ ...curr });
    }
  }
  return merged;
}

export function sumMergedHours(intervals: TimestampInterval[]): number {
  const merged = mergeTimestampIntervals(intervals);
  const totalMs = merged.reduce((s, i) => s + (i.endMs - i.startMs), 0);
  return Math.round((totalMs / 3_600_000) * 10) / 10;
}

export async function getReportsData(dateFrom?: string, dateTo?: string) {
  const now = new Date();
  const defaultFrom = formatJalaliAscii(addTehranDays(now, -29));
  const defaultTo = formatJalaliAscii(now);

  const fromStr = dateFrom || defaultFrom;
  const toStr = dateTo || defaultTo;

  const startUtc =
    parseJalaliToUtc(fromStr, "00:00") ?? getTehranDayBounds(addTehranDays(now, -29)).start;
  const endUtc =
    parseJalaliToUtc(toStr, "23:59") ?? getTehranDayBounds(now).end;
  const { start: todayStart } = getTehranDayBounds(now);

  const [employees, projects, equipmentList, movementsInRange, invoicesInRange, allEquipmentCounts] =
    await Promise.all([
      db.employee.findMany({
        where: { archivedAt: null },
        orderBy: [{ isActive: "desc" }, { firstName: "asc" }],
        include: {
          taskAssignments: {
            where: { task: { archivedAt: null } },
            include: {
              task: {
                select: {
                  id: true,
                  deadline: true,
                  completedAt: true,
                  status: { select: { isCompleted: true } },
                },
              },
            },
          },
          eventAssignments: {
            where: {
              event: {
                archivedAt: null,
                status: { not: "CANCELLED" },
                eventDate: { gte: startUtc, lte: endUtc },
              },
            },
            include: {
              event: {
                select: { id: true, startAt: true, endAt: true },
              },
            },
          },
        },
      }),
      db.project.findMany({
        where: { archivedAt: null },
        orderBy: { createdAt: "desc" },
        include: {
          tasks: {
            where: { archivedAt: null },
            select: {
              id: true,
              deadline: true,
              completedAt: true,
              status: { select: { isCompleted: true } },
            },
          },
          _count: {
            select: {
              scheduleEvents: {
                where: {
                  archivedAt: null,
                  eventDate: { gte: startUtc, lte: endUtc },
                },
              },
              equipment: { where: { archivedAt: null } },
              invoices: { where: { archivedAt: null } },
            },
          },
        },
      }),
      db.equipment.findMany({
        where: { archivedAt: null, receivedAt: { gte: startUtc, lte: endUtc } },
        orderBy: { receivedAt: "desc" },
        include: { project: { select: { name: true, code: true } } },
      }),
      db.equipmentMovement.count({
        where: { createdAt: { gte: startUtc, lte: endUtc } },
      }),
      db.invoice.findMany({
        where: { archivedAt: null, receivedAt: { gte: startUtc, lte: endUtc } },
        orderBy: { receivedAt: "desc" },
        include: { project: { select: { name: true, code: true } } },
      }),
      db.equipment.groupBy({
        by: ["status"],
        where: { archivedAt: null },
        _count: { _all: true },
      }),
    ]);

  const employeeReports = employees.map((emp) => {
    const completedTasksInRange = emp.taskAssignments.filter(
      (a) =>
        a.task.status.isCompleted &&
        a.task.completedAt &&
        a.task.completedAt >= startUtc &&
        a.task.completedAt <= endUtc
    ).length;

    const overdueTasks = emp.taskAssignments.filter(
      (a) =>
        !a.task.status.isCompleted &&
        a.task.deadline &&
        a.task.deadline < todayStart
    ).length;

    const openTasks = emp.taskAssignments.filter(
      (a) => !a.task.status.isCompleted
    ).length;

    const intervals: TimestampInterval[] = [];
    for (const ea of emp.eventAssignments) {
      if (ea.event.startAt && ea.event.endAt) {
        const s = Math.max(ea.event.startAt.getTime(), startUtc.getTime());
        const e = Math.min(ea.event.endAt.getTime(), endUtc.getTime());
        if (e > s) intervals.push({ startMs: s, endMs: e });
      }
    }

    return {
      id: emp.id,
      name: `${emp.firstName} ${emp.lastName}`,
      isActive: emp.isActive,
      completedTasks: completedTasksInRange,
      overdueTasks,
      openTasks,
      scheduledEvents: emp.eventAssignments.length,
      scheduledHours: sumMergedHours(intervals),
    };
  });

  const projectReports = projects.map((p) => {
    const totalTasks = p.tasks.length;
    const completedTasks = p.tasks.filter((t) => t.status.isCompleted).length;
    const overdueTasks = p.tasks.filter(
      (t) => !t.status.isCompleted && t.deadline && t.deadline < todayStart
    ).length;

    return {
      id: p.id,
      code: p.code,
      name: p.name,
      clientName: p.clientName,
      status: p.status,
      totalTasks,
      completedTasks,
      overdueTasks,
      eventsInRange: p._count.scheduleEvents,
      equipmentCount: p._count.equipment,
      invoiceCount: p._count.invoices,
    };
  });

  const totalInvoicesAmount = invoicesInRange.reduce(
    (sum, inv) => sum + inv.amount,
    0n
  );
  const handedToCommerceCount = invoicesInRange.filter(
    (i) => i.handedToCommerceAt !== null || i.status === "HANDED_TO_COMMERCE"
  ).length;
  const handedToAccountingCount = invoicesInRange.filter(
    (i) => i.handedToAccountingAt !== null || i.status === "HANDED_TO_ACCOUNTING"
  ).length;

  return {
    dateFrom: fromStr,
    dateTo: toStr,
    employeeReports,
    projectReports,
    equipmentInRange: equipmentList,
    equipmentStatusSummary: allEquipmentCounts,
    movementsInRange,
    invoicesInRange,
    invoiceSummary: {
      count: invoicesInRange.length,
      totalAmount: totalInvoicesAmount,
      handedToCommerceCount,
      handedToAccountingCount,
    },
  };
}
