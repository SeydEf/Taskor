import {
  formatJalaliAscii,
  formatJalaliDate,
  getTehranDayBounds,
  getTehranWallParts,
  getTehranWeekday,
} from "@/lib/jalali";
import { minutesToTimeString } from "@/lib/labels";
import { findConflictsInMemory, type ExistingTimedEvent } from "./overlap";

export interface MinuteInterval {
  startMin: number; // 0..1440 in Asia/Tehran
  endMin: number;
}

export interface CapacityEmployeeProfile {
  id: string;
  firstName: string;
  lastName: string;
  jobTitle: string | null;
  workingDays: number[]; // JS getDay() 0..6
  workStartMin: number;
  workEndMin: number;
}

export interface DayCapacitySummary {
  jalaliKey: string;
  jalaliDisplay: string;
  weekdayLabel: string;
  isWorkingDay: boolean;
  capacityMinutes: number;
  scheduledMinutes: number;
  freeMinutes: number;
  freeSlots: { startMin: number; endMin: number; label: string }[];
  events: {
    id: string;
    title: string;
    startMin: number | null;
    endMin: number | null;
    timeLabel: string;
    hasConflict: boolean;
  }[];
  hasConflict: boolean;
}

/**
 * Merges overlapping/adjacent minute intervals into sorted disjoint intervals.
 */
export function mergeMinuteIntervals(
  intervals: MinuteInterval[]
): MinuteInterval[] {
  const valid = intervals
    .filter((i) => i.endMin > i.startMin)
    .sort((a, b) => a.startMin - b.startMin);
  if (valid.length === 0) return [];

  const merged: MinuteInterval[] = [{ ...valid[0] }];
  for (let i = 1; i < valid.length; i++) {
    const curr = valid[i];
    const last = merged[merged.length - 1];
    if (curr.startMin <= last.endMin) {
      last.endMin = Math.max(last.endMin, curr.endMin);
    } else {
      merged.push({ ...curr });
    }
  }
  return merged;
}

export function sumIntervalMinutes(intervals: MinuteInterval[]): number {
  return intervals.reduce((acc, i) => acc + Math.max(0, i.endMin - i.startMin), 0);
}

/**
 * Subtracts merged busy intervals from a [workStartMin, workEndMin] window.
 */
export function computeFreeMinuteSlots(
  windowStart: number,
  windowEnd: number,
  busyIntervals: MinuteInterval[]
): MinuteInterval[] {
  if (windowEnd <= windowStart) return [];
  const mergedBusy = mergeMinuteIntervals(busyIntervals);
  const free: MinuteInterval[] = [];
  let cursor = windowStart;

  for (const busy of mergedBusy) {
    if (busy.endMin <= cursor) continue;
    if (busy.startMin >= windowEnd) break;
    if (busy.startMin > cursor) {
      free.push({ startMin: cursor, endMin: Math.min(busy.startMin, windowEnd) });
    }
    cursor = Math.max(cursor, busy.endMin);
    if (cursor >= windowEnd) break;
  }

  if (cursor < windowEnd) {
    free.push({ startMin: cursor, endMin: windowEnd });
  }
  return free;
}

/**
 * Clips a UTC [startAt, endAt) interval to a Tehran day's [0..1440] minutes.
 */
export function clipEventToTehranDayMinutes(
  startAt: Date,
  endAt: Date,
  dayAnchor: Date
): MinuteInterval | null {
  const { start: dayStart, end: dayEnd } = getTehranDayBounds(dayAnchor);
  const clippedStart = Math.max(startAt.getTime(), dayStart.getTime());
  const clippedEnd = Math.min(endAt.getTime(), dayEnd.getTime() + 1);
  if (clippedEnd <= clippedStart) return null;

  const sParts = getTehranWallParts(new Date(clippedStart));
  const startMin = sParts.hour * 60 + sParts.minute;
  const durationMin = Math.round((clippedEnd - clippedStart) / 60_000);
  const endMin = Math.min(1440, startMin + durationMin);
  if (endMin <= startMin) return null;
  return { startMin, endMin };
}

export interface CapacityInputEvent {
  id: string;
  title: string;
  eventDate: Date;
  startAt: Date | null;
  endAt: Date | null;
  status: string;
  assignees: {
    employeeId: string;
    employee: { firstName: string; lastName: string };
  }[];
}

export function computeEmployeeDayCapacity(
  employee: CapacityEmployeeProfile,
  dayAnchor: Date,
  employeeEventsOnDay: CapacityInputEvent[],
  allTimedEventsForConflictCheck: ExistingTimedEvent[]
): DayCapacitySummary {
  const jalaliKey = formatJalaliAscii(dayAnchor);
  const jalaliDisplay = formatJalaliDate(dayAnchor);
  const weekdayLabel = formatJalaliDate(dayAnchor, "EEEE");
  const weekday = getTehranWeekday(dayAnchor);
  const isWorkingDay = employee.workingDays.includes(weekday);
  const capacityMinutes = isWorkingDay
    ? Math.max(0, employee.workEndMin - employee.workStartMin)
    : 0;

  const activeEvents = employeeEventsOnDay.filter(
    (e) => e.status !== "CANCELLED"
  );

  const busyIntervals: MinuteInterval[] = [];
  let hasAnyDayConflict = false;

  const formattedEvents = activeEvents.map((ev) => {
    if (!ev.startAt || !ev.endAt) {
      return {
        id: ev.id,
        title: ev.title,
        startMin: null,
        endMin: null,
        timeLabel: "بدون ساعت",
        hasConflict: false,
      };
    }

    const clipped = clipEventToTehranDayMinutes(ev.startAt, ev.endAt, dayAnchor);
    if (clipped) {
      busyIntervals.push(clipped);
    }

    const conflicts = findConflictsInMemory(
      {
        excludeEventId: ev.id,
        startAt: ev.startAt,
        endAt: ev.endAt,
        employeeIds: [employee.id],
      },
      allTimedEventsForConflictCheck
    );
    const hasConflict = conflicts.length > 0;
    if (hasConflict) hasAnyDayConflict = true;

    const timeLabel = clipped
      ? `${minutesToTimeString(clipped.startMin)}-${minutesToTimeString(clipped.endMin)}`
      : "—";

    return {
      id: ev.id,
      title: ev.title,
      startMin: clipped?.startMin ?? null,
      endMin: clipped?.endMin ?? null,
      timeLabel,
      hasConflict,
    };
  });

  const mergedBusy = mergeMinuteIntervals(busyIntervals);
  const scheduledMinutes = sumIntervalMinutes(mergedBusy);

  const freeIntervals = isWorkingDay
    ? computeFreeMinuteSlots(employee.workStartMin, employee.workEndMin, mergedBusy)
    : [];
  const freeMinutes = sumIntervalMinutes(freeIntervals);

  return {
    jalaliKey,
    jalaliDisplay,
    weekdayLabel,
    isWorkingDay,
    capacityMinutes,
    scheduledMinutes,
    freeMinutes,
    freeSlots: freeIntervals.map((f) => ({
      ...f,
      label: `${minutesToTimeString(f.startMin)} تا ${minutesToTimeString(f.endMin)}`,
    })),
    events: formattedEvents,
    hasConflict: hasAnyDayConflict,
  };
}
