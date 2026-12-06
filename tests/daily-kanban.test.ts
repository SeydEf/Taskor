import { describe, expect, it } from "vitest";
import { buildDailyKanbanItems } from "@/app/(app)/daily/DailyKanbanBoard";
import type { DailyEventItem } from "@/app/(app)/daily/DailyOperationsWorkspace";
import { moveScheduleEventSchema } from "@/modules/schedule/validators";

function makeEvent(overrides: Partial<DailyEventItem>): DailyEventItem {
  return {
    id: "ev-1",
    title: "برنامه تست",
    description: null,
    projectId: null,
    projectLabel: null,
    teamId: null,
    teamName: null,
    location: null,
    eventDateJalali: "1405/09/14",
    eventDateDisplay: "۱۴۰۵/۰۹/۱۴",
    hasTime: true,
    startTime: "09:00",
    endTime: "11:00",
    startHour: 9,
    status: "PLANNED",
    priority: "MEDIUM",
    color: null,
    sortOrder: 0,
    assigneeIds: [],
    assigneeNames: [],
    hasConflict: false,
    ...overrides,
  };
}

describe("daily kanban board items builder", () => {
  const today = [makeEvent({ id: "t-1", status: "IN_PROGRESS" })];
  const overdue = [
    makeEvent({ id: "ov-1", status: "PLANNED", eventDateDisplay: "۱۴۰۵/۰۹/۱۲" }),
    makeEvent({ id: "ov-2", status: "COMPLETED", eventDateDisplay: "۱۴۰۵/۰۹/۱۱" }),
    makeEvent({ id: "t-1", status: "PLANNED" }),
  ];

  it("shows only today events when includeOverdue is false", () => {
    const res = buildDailyKanbanItems(today, overdue, false);
    expect(res).toHaveLength(1);
    expect(res[0].id).toBe("t-1");
    expect(res[0].isOverdueCarryover).toBe(false);
  });

  it("merges incomplete overdue events without duplicates when includeOverdue is true", () => {
    const res = buildDailyKanbanItems(today, overdue, true);
    expect(res.map((r) => r.id)).toEqual(["t-1", "ov-1"]);
    expect(res[0].isOverdueCarryover).toBe(false);
    expect(res[1].isOverdueCarryover).toBe(true);
  });

  it("sorts items ascending by sortOrder for priority ordering", () => {
    const unordered = [
      makeEvent({ id: "ev-b", sortOrder: 2 }),
      makeEvent({ id: "ev-a", sortOrder: 0 }),
      makeEvent({ id: "ev-c", sortOrder: 1 }),
    ];
    const res = buildDailyKanbanItems(unordered, [], false);
    expect(res.map((r) => r.id)).toEqual(["ev-a", "ev-c", "ev-b"]);
  });

  it("validates moveScheduleEventSchema inputs", () => {
    const ok = moveScheduleEventSchema.safeParse({
      eventId: "11111111-1111-4111-8111-111111111111",
      targetStatus: "IN_PROGRESS",
      orderedEventIds: [
        "11111111-1111-4111-8111-111111111111",
        "22222222-2222-4222-8222-222222222222",
      ],
    });
    expect(ok.success).toBe(true);

    const emptyOrder = moveScheduleEventSchema.safeParse({
      eventId: "11111111-1111-4111-8111-111111111111",
      targetStatus: "PLANNED",
      orderedEventIds: [],
    });
    expect(emptyOrder.success).toBe(false);
  });
});
