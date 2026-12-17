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
          eventAssignments: {
            where: {
              event: {
                archivedAt: null,
                status: { not: "CANCELLED" },
              },
            },
            include: {
              event: {
                select: {
                  id: true,
                  status: true,
                  eventDate: true,
                  startAt: true,
                  endAt: true,
                },
              },
            },
          },
        },
      }),
      db.project.findMany({
        where: { archivedAt: null },
        orderBy: { createdAt: "desc" },
        include: {
          scheduleEvents: {
            where: { archivedAt: null, status: { not: "CANCELLED" } },
            select: {
              id: true,
              status: true,
              eventDate: true,
            },
          },
          _count: {
            select: {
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
    let completedEvents = 0;
    let openEvents = 0;
    let overdueEvents = 0;
    let scheduledEvents = 0;
    const intervals: TimestampInterval[] = [];

    for (const ea of emp.eventAssignments) {
      const ev = ea.event;
      const inRange = ev.eventDate >= startUtc && ev.eventDate <= endUtc;

      if (inRange) {
        scheduledEvents += 1;
        if (ev.status === "COMPLETED") {
          completedEvents += 1;
        }
        if (ev.startAt && ev.endAt) {
          const s = Math.max(ev.startAt.getTime(), startUtc.getTime());
          const e = Math.min(ev.endAt.getTime(), endUtc.getTime());
          if (e > s) intervals.push({ startMs: s, endMs: e });
        }
      }

      if (ev.status === "PLANNED" || ev.status === "IN_PROGRESS") {
        openEvents += 1;
        if (ev.eventDate < todayStart) {
          overdueEvents += 1;
        }
      }
    }

    return {
      id: emp.id,
      name: `${emp.firstName} ${emp.lastName}`,
      isActive: emp.isActive,
      completedEvents,
      openEvents,
      overdueEvents,
      scheduledEvents,
      scheduledHours: sumMergedHours(intervals),
    };
  });

  const projectReports = projects.map((p) => {
    const totalEvents = p.scheduleEvents.length;
    let completedEvents = 0;
    let overdueEvents = 0;
    let eventsInRange = 0;

    for (const ev of p.scheduleEvents) {
      if (ev.status === "COMPLETED") {
        completedEvents += 1;
      } else if (ev.eventDate < todayStart) {
        overdueEvents += 1;
      }
      if (ev.eventDate >= startUtc && ev.eventDate <= endUtc) {
        eventsInRange += 1;
      }
    }

    const completionRate =
      totalEvents > 0 ? Math.round((completedEvents / totalEvents) * 100) : 0;

    return {
      id: p.id,
      code: p.code,
      name: p.name,
      clientName: p.clientName,
      status: p.status,
      totalEvents,
      completedEvents,
      overdueEvents,
      completionRate,
      eventsInRange,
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
