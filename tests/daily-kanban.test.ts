import { describe, expect, it } from "vitest";
import { buildDailyKanbanItems } from "@/app/(app)/daily/DailyKanbanBoard";
import type { DailyEventItem } from "@/app/(app)/daily/DailyOperationsWorkspace";

function makeEvent(overrides: Partial<DailyEventItem>): DailyEventItem {
  return {
    id: "ev-1",
    title: "برنامه تست",
    description: null,
    projectId: null,
    projectLabel: null,
    taskId: null,
    taskTitle: null,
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
});
