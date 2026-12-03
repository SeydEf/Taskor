import { describe, expect, it } from "vitest";
import { parseJalaliToUtc } from "@/lib/jalali";
import {
  computeEmployeeDayCapacity,
  computeFreeMinuteSlots,
  mergeMinuteIntervals,
  sumIntervalMinutes,
  type CapacityEmployeeProfile,
  type CapacityInputEvent,
} from "@/modules/capacity/engine";
import type { ExistingTimedEvent } from "@/modules/capacity/overlap";

describe("capacity interval math", () => {
  it("merges overlapping intervals without double-counting minutes", () => {
    const merged = mergeMinuteIntervals([
      { startMin: 540, endMin: 660 }, // 09:00-11:00 (120m)
      { startMin: 600, endMin: 720 }, // 10:00-12:00 (120m)
      { startMin: 840, endMin: 900 }, // 14:00-15:00 (60m)
    ]);
    expect(merged).toEqual([
      { startMin: 540, endMin: 720 },
      { startMin: 840, endMin: 900 },
    ]);
    expect(sumIntervalMinutes(merged)).toBe(240);
  });

  it("computes exact free time slots within working hours", () => {
    const free = computeFreeMinuteSlots(480, 1020, [
      { startMin: 540, endMin: 660 }, // 09:00-11:00
      { startMin: 780, endMin: 900 }, // 13:00-15:00
    ]);
    expect(free).toEqual([
      { startMin: 480, endMin: 540 }, // 08:00-09:00
      { startMin: 660, endMin: 780 }, // 11:00-13:00
      { startMin: 900, endMin: 1020 }, // 15:00-17:00
    ]);
  });
});

describe("employee day capacity computation", () => {
  const emp: CapacityEmployeeProfile = {
    id: "emp-1",
    firstName: "علی",
    lastName: "رضایی",
    jobTitle: "تکنسین شبکه",
    workingDays: [6, 0, 1, 2, 3], // Sat-Wed
    workStartMin: 480, // 08:00
    workEndMin: 1020, // 17:00 (540 min)
  };

  // 1405/01/01 is Saturday (2026-03-21)
  const satDay = parseJalaliToUtc("1405/01/01", "12:00")!;
  // 1405/01/07 is Friday (2026-03-27)
  const friDay = parseJalaliToUtc("1405/01/07", "12:00")!;

  it("merges overlapping events, flags conflicts, and ignores untimed/cancelled events", () => {
    const ev1Start = parseJalaliToUtc("1405/01/01", "09:00")!;
    const ev1End = parseJalaliToUtc("1405/01/01", "11:00")!;
    const ev2Start = parseJalaliToUtc("1405/01/01", "10:00")!;
    const ev2End = parseJalaliToUtc("1405/01/01", "12:00")!;

    const dayEvents: CapacityInputEvent[] = [
      {
        id: "ev-1",
        title: "برنامه ۱",
        eventDate: satDay,
        startAt: ev1Start,
        endAt: ev1End,
        status: "PLANNED",
        assignees: [
          {
            employeeId: emp.id,
            employee: { firstName: "علی", lastName: "رضایی" },
          },
        ],
      },
      {
        id: "ev-2",
        title: "برنامه ۲ (متداخل)",
        eventDate: satDay,
        startAt: ev2Start,
        endAt: ev2End,
        status: "IN_PROGRESS",
        assignees: [
          {
            employeeId: emp.id,
            employee: { firstName: "علی", lastName: "رضایی" },
          },
        ],
      },
      {
        id: "ev-untimed",
        title: "کار بدون ساعت",
        eventDate: satDay,
        startAt: null,
        endAt: null,
        status: "PLANNED",
        assignees: [
          {
            employeeId: emp.id,
            employee: { firstName: "علی", lastName: "رضایی" },
          },
        ],
      },
      {
        id: "ev-cancelled",
        title: "لغوشده",
        eventDate: satDay,
        startAt: parseJalaliToUtc("1405/01/01", "14:00")!,
        endAt: parseJalaliToUtc("1405/01/01", "16:00")!,
        status: "CANCELLED",
        assignees: [
          {
            employeeId: emp.id,
            employee: { firstName: "علی", lastName: "رضایی" },
          },
        ],
      },
    ];

    const allTimed = dayEvents.filter(
      (e): e is ExistingTimedEvent & CapacityInputEvent =>
        e.startAt !== null && e.endAt !== null && e.status !== "CANCELLED"
    );

    const summary = computeEmployeeDayCapacity(emp, satDay, dayEvents, allTimed);

    expect(summary.isWorkingDay).toBe(true);
    expect(summary.capacityMinutes).toBe(540);
    // 09:00-11:00 merged with 10:00-12:00 = 180 minutes occupied (not 240!)
    expect(summary.scheduledMinutes).toBe(180);
    expect(summary.freeMinutes).toBe(360);
    expect(summary.hasConflict).toBe(true);
    expect(summary.freeSlots.map((s) => s.label)).toEqual([
      "08:00 تا 09:00",
      "12:00 تا 17:00",
    ]);
  });

  it("reports zero capacity and no free slots on non-working days", () => {
    const summary = computeEmployeeDayCapacity(emp, friDay, [], []);
    expect(summary.isWorkingDay).toBe(false);
    expect(summary.capacityMinutes).toBe(0);
    expect(summary.freeMinutes).toBe(0);
    expect(summary.freeSlots).toEqual([]);
  });
});
