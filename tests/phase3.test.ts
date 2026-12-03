import { describe, expect, it } from "vitest";
import {
  findConflictsInMemory,
  intervalsOverlap,
  type ExistingTimedEvent,
} from "@/modules/capacity/overlap";
import { scheduleEventSchema } from "@/modules/schedule/validators";
import { reorderColumnIds } from "@/modules/tasks/service";
import { taskSchema } from "@/modules/tasks/validators";

describe("schedule overlap and conflict detection", () => {
  const emp1 = "11111111-1111-4111-8111-111111111111";
  const emp2 = "22222222-2222-4222-8222-222222222222";

  const existing: ExistingTimedEvent[] = [
    {
      id: "ev-1",
      title: "نصب رک طبقه دوم",
      startAt: new Date("2026-03-21T05:30:00.000Z"), // 09:00 Tehran
      endAt: new Date("2026-03-21T07:30:00.000Z"), // 11:00 Tehran
      assignees: [
        {
          employeeId: emp1,
          employee: { firstName: "علی", lastName: "رضایی" },
        },
      ],
    },
  ];

  it("treats adjacent half-open intervals as non-overlapping", () => {
    expect(
      intervalsOverlap(
        new Date("2026-03-21T07:30:00.000Z"),
        new Date("2026-03-21T09:30:00.000Z"),
        existing[0].startAt,
        existing[0].endAt
      )
    ).toBe(false);
  });

  it("detects overlap for the same employee and ignores different employees or self", () => {
    const conflicts = findConflictsInMemory(
      {
        startAt: new Date("2026-03-21T06:30:00.000Z"), // 10:00 Tehran
        endAt: new Date("2026-03-21T08:30:00.000Z"), // 12:00 Tehran
        employeeIds: [emp1, emp2],
      },
      existing
    );
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].employeeId).toBe(emp1);
    expect(conflicts[0].conflictingTitle).toBe("نصب رک طبقه دوم");

    expect(
      findConflictsInMemory(
        {
          startAt: new Date("2026-03-21T06:30:00.000Z"),
          endAt: new Date("2026-03-21T08:30:00.000Z"),
          employeeIds: [emp2],
        },
        existing
      )
    ).toHaveLength(0);

    expect(
      findConflictsInMemory(
        {
          excludeEventId: "ev-1",
          startAt: new Date("2026-03-21T06:30:00.000Z"),
          endAt: new Date("2026-03-21T08:30:00.000Z"),
          employeeIds: [emp1],
        },
        existing
      )
    ).toHaveLength(0);

    expect(
      findConflictsInMemory(
        { startAt: null, endAt: null, employeeIds: [emp1] },
        existing
      )
    ).toHaveLength(0);
  });
});

describe("kanban reorder logic", () => {
  it("reorders within column and inserts across columns at clamped index", () => {
    expect(reorderColumnIds(["a", "b", "c"], "c", 0)).toEqual(["c", "a", "b"]);
    expect(reorderColumnIds(["a", "b"], "x", 1)).toEqual(["a", "x", "b"]);
    expect(reorderColumnIds(["a", "b"], "x", 99)).toEqual(["a", "b", "x"]);
  });
});

describe("task and schedule validators", () => {
  it("validates timed and untimed schedule events", () => {
    const timed = scheduleEventSchema.safeParse({
      title: "بازدید سایت",
      eventDate: "۱۴۰۵/۰۱/۱۰",
      hasTime: true,
      startTime: "۰۹:۰۰",
      endTime: "۱۱:۳۰",
      assigneeIds: [],
    });
    expect(timed.success).toBe(true);

    const badTime = scheduleEventSchema.safeParse({
      title: "بازدید سایت",
      eventDate: "1405/01/10",
      hasTime: true,
      startTime: "14:00",
      endTime: "12:00",
      assigneeIds: [],
    });
    expect(badTime.success).toBe(false);

    const untimed = scheduleEventSchema.safeParse({
      title: "کار بدون ساعت",
      eventDate: "1405/01/10",
      hasTime: false,
      assigneeIds: [],
    });
    expect(untimed.success).toBe(true);
  });

  it("validates task input and color hex", () => {
    const valid = taskSchema.safeParse({
      title: "تنظیم دوربین",
      projectId: "11111111-1111-4111-8111-111111111111",
      priority: "URGENT",
      color: "#2563eb",
      deadline: "۱۴۰۵/۰۲/۰۱",
      assigneeIds: [],
    });
    expect(valid.success).toBe(true);

    const badColor = taskSchema.safeParse({
      title: "تنظیم دوربین",
      projectId: "11111111-1111-4111-8111-111111111111",
      color: "red",
      assigneeIds: [],
    });
    expect(badColor.success).toBe(false);
  });
});
