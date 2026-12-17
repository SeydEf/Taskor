import { db } from "@/lib/db";
import {
  addTehranDays,
  formatJalaliAscii,
  formatJalaliDate,
  formatTehranTime,
  getTehranDayBounds,
  getTehranWeekday,
  parseJalaliToUtc,
} from "@/lib/jalali";
import {
  computeEmployeeDayCapacity,
  type DayCapacitySummary,
} from "./engine";
import { detectScheduleConflicts, type ExistingTimedEvent } from "./overlap";

export interface EmployeeWeeklyCapacityRow {
  employee: {
    id: string;
    firstName: string;
    lastName: string;
    jobTitle: string | null;
    workStartMin: number;
    workEndMin: number;
    workingDays: number[];
  };
  openEventsCount: number;
  todayEventsCount: number;
  upcomingEventsCount: number;
  weeklyCapacityMinutes: number;
  weeklyScheduledMinutes: number;
  weeklyFreeMinutes: number;
  utilizationPercent: number;
  conflictDaysCount: number;
  days: DayCapacitySummary[];
}

export interface CapacityMatrixFilter {
  weekAnchorJalali?: string;
  employeeId?: string;
  teamId?: string;
}

export async function getWeeklyCapacityMatrix(
  filters: CapacityMatrixFilter = {}
) {
  const anchor = filters.weekAnchorJalali
    ? (parseJalaliToUtc(filters.weekAnchorJalali, "12:00") ?? new Date())
    : new Date();
  const { start: anchorStart } = getTehranDayBounds(anchor);

  // Persian week starts on Saturday (JS getDay() === 6)
  const offsetFromSaturday = (getTehranWeekday(anchorStart) + 1) % 7;
  const weekStart = addTehranDays(anchorStart, -offsetFromSaturday);
  const weekDays = Array.from({ length: 7 }, (_, i) =>
    addTehranDays(weekStart, i)
  );
  const { end: weekEnd } = getTehranDayBounds(weekDays[6]);

  const { start: todayStart, end: todayEnd } = getTehranDayBounds(new Date());

  const employees = await db.employee.findMany({
    where: {
      archivedAt: null,
      isActive: true,
      ...(filters.employeeId ? { id: filters.employeeId } : {}),
      ...(filters.teamId
        ? { teamMemberships: { some: { teamId: filters.teamId } } }
        : {}),
    },
    orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
    select: {
      id: true,
      firstName: true,
      lastName: true,
      jobTitle: true,
      workingDays: true,
      workStartMin: true,
      workEndMin: true,
    },
  });

  const employeeIds = employees.map((e) => e.id);
  if (employeeIds.length === 0) {
    return {
      currentJalali: formatJalaliAscii(anchorStart),
      todayJalali: formatJalaliAscii(new Date()),
      prevWeekJalali: formatJalaliAscii(addTehranDays(weekStart, -7)),
      nextWeekJalali: formatJalaliAscii(addTehranDays(weekStart, 7)),
      weekDays: weekDays.map((d) => ({
        jalaliKey: formatJalaliAscii(d),
        jalaliDisplay: formatJalaliDate(d),
        weekdayLabel: formatJalaliDate(d, "EEEE"),
      })),
      rows: [] as EmployeeWeeklyCapacityRow[],
    };
  }

  const [weekEvents, openEventCounts, todayEventCounts, upcomingEventCounts] =
    await Promise.all([
      db.scheduleEvent.findMany({
        where: {
          archivedAt: null,
          status: { not: "CANCELLED" },
          eventDate: { gte: weekStart, lte: weekEnd },
          assignees: { some: { employeeId: { in: employeeIds } } },
        },
        orderBy: [{ startAt: "asc" }, { createdAt: "asc" }],
        select: {
          id: true,
          title: true,
          eventDate: true,
          startAt: true,
          endAt: true,
          status: true,
          assignees: {
            select: {
              employeeId: true,
              employee: { select: { firstName: true, lastName: true } },
            },
          },
        },
      }),
      db.eventAssignee.groupBy({
        by: ["employeeId"],
        where: {
          employeeId: { in: employeeIds },
          event: {
            archivedAt: null,
            status: { in: ["PLANNED", "IN_PROGRESS"] },
          },
        },
        _count: { _all: true },
      }),
      db.eventAssignee.groupBy({
        by: ["employeeId"],
        where: {
          employeeId: { in: employeeIds },
          event: {
            archivedAt: null,
            status: { not: "CANCELLED" },
            eventDate: { gte: todayStart, lte: todayEnd },
          },
        },
        _count: { _all: true },
      }),
      db.eventAssignee.groupBy({
        by: ["employeeId"],
        where: {
          employeeId: { in: employeeIds },
          event: {
            archivedAt: null,
            status: { not: "CANCELLED" },
            eventDate: { gte: todayStart },
          },
        },
        _count: { _all: true },
      }),
    ]);

  const openEventMap = new Map(
    openEventCounts.map((r) => [r.employeeId, r._count._all])
  );
  const todayCountMap = new Map(
    todayEventCounts.map((r) => [r.employeeId, r._count._all])
  );
  const upcomingCountMap = new Map(
    upcomingEventCounts.map((r) => [r.employeeId, r._count._all])
  );

  const timedForConflictCheck: ExistingTimedEvent[] = weekEvents.filter(
    (e): e is typeof e & { startAt: Date; endAt: Date } =>
      e.startAt !== null && e.endAt !== null
  );

  const rows: EmployeeWeeklyCapacityRow[] = employees.map((emp) => {
    const empEvents = weekEvents.filter((ev) =>
      ev.assignees.some((a) => a.employeeId === emp.id)
    );

    const days = weekDays.map((dayAnchor) => {
      const dayKey = formatJalaliAscii(dayAnchor);
      const eventsOnDay = empEvents.filter(
        (ev) => formatJalaliAscii(ev.eventDate) === dayKey
      );
      return computeEmployeeDayCapacity(
        emp,
        dayAnchor,
        eventsOnDay,
        timedForConflictCheck
      );
    });

    const weeklyCapacityMinutes = days.reduce(
      (sum, d) => sum + d.capacityMinutes,
      0
    );
    const weeklyScheduledMinutes = days.reduce(
      (sum, d) => sum + d.scheduledMinutes,
      0
    );
    const weeklyFreeMinutes = days.reduce((sum, d) => sum + d.freeMinutes, 0);
    const conflictDaysCount = days.filter((d) => d.hasConflict).length;
    const utilizationPercent =
      weeklyCapacityMinutes > 0
        ? Math.min(
            999,
            Math.round((weeklyScheduledMinutes / weeklyCapacityMinutes) * 100)
          )
        : 0;

    return {
      employee: emp,
      openEventsCount: openEventMap.get(emp.id) ?? 0,
      todayEventsCount: todayCountMap.get(emp.id) ?? 0,
      upcomingEventsCount: upcomingCountMap.get(emp.id) ?? 0,
      weeklyCapacityMinutes,
      weeklyScheduledMinutes,
      weeklyFreeMinutes,
      utilizationPercent,
      conflictDaysCount,
      days,
    };
  });

  return {
    currentJalali: formatJalaliAscii(anchorStart),
    todayJalali: formatJalaliAscii(new Date()),
    prevWeekJalali: formatJalaliAscii(addTehranDays(weekStart, -7)),
    nextWeekJalali: formatJalaliAscii(addTehranDays(weekStart, 7)),
    weekDays: weekDays.map((d) => ({
      jalaliKey: formatJalaliAscii(d),
      jalaliDisplay: formatJalaliDate(d),
      weekdayLabel: formatJalaliDate(d, "EEEE"),
    })),
    rows,
  };
}

export async function previewEmployeesCapacityForSlot(input: {
  dateJalali: string;
  startTime?: string;
  endTime?: string;
  employeeIds: string[];
  excludeEventId?: string;
}) {
  if (input.employeeIds.length === 0) return [];
  const dayAnchor = parseJalaliToUtc(input.dateJalali, "12:00");
  if (!dayAnchor) return [];

  const { start: dayStart, end: dayEnd } = getTehranDayBounds(dayAnchor);
  const startAt = input.startTime
    ? parseJalaliToUtc(input.dateJalali, input.startTime)
    : null;
  const endAt = input.endTime
    ? parseJalaliToUtc(input.dateJalali, input.endTime)
    : null;

  const [employees, dayEvents, conflicts] = await Promise.all([
    db.employee.findMany({
      where: { id: { in: input.employeeIds }, archivedAt: null },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        jobTitle: true,
        workingDays: true,
        workStartMin: true,
        workEndMin: true,
      },
    }),
    db.scheduleEvent.findMany({
      where: {
        archivedAt: null,
        status: { not: "CANCELLED" },
        eventDate: { gte: dayStart, lte: dayEnd },
        assignees: { some: { employeeId: { in: input.employeeIds } } },
      },
      select: {
        id: true,
        title: true,
        eventDate: true,
        startAt: true,
        endAt: true,
        status: true,
        assignees: {
          select: {
            employeeId: true,
            employee: { select: { firstName: true, lastName: true } },
          },
        },
      },
    }),
    startAt && endAt && endAt > startAt
      ? detectScheduleConflicts(db, {
          excludeEventId: input.excludeEventId,
          startAt,
          endAt,
          employeeIds: input.employeeIds,
        })
      : Promise.resolve([]),
  ]);

  const timedForConflictCheck: ExistingTimedEvent[] = dayEvents.filter(
    (e): e is typeof e & { startAt: Date; endAt: Date } =>
      e.startAt !== null && e.endAt !== null
  );

  return employees.map((emp) => {
    const empEvents = dayEvents.filter((ev) =>
      ev.assignees.some((a) => a.employeeId === emp.id)
    );
    const summary = computeEmployeeDayCapacity(
      emp,
      dayAnchor,
      empEvents,
      timedForConflictCheck
    );
    const empConflicts = conflicts
      .filter((c) => c.employeeId === emp.id)
      .map((c) => ({
        title: c.conflictingTitle,
        timeRange: `${formatTehranTime(c.startAt)} تا ${formatTehranTime(c.endAt)}`,
      }));

    return {
      employeeId: emp.id,
      employeeName: `${emp.firstName} ${emp.lastName}`,
      isWorkingDay: summary.isWorkingDay,
      scheduledMinutes: summary.scheduledMinutes,
      freeMinutes: summary.freeMinutes,
      freeSlots: summary.freeSlots.map((s) => s.label),
      conflicts: empConflicts,
    };
  });
}
