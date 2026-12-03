import { describe, expect, it } from "vitest";
import { getEntityHref } from "@/components/shared/ActivityFeed";
import {
  mergeTimestampIntervals,
  sumMergedHours,
} from "@/modules/reports/service";

describe("report hours aggregation", () => {
  it("merges overlapping timestamp intervals without double counting", () => {
    const t0 = new Date("2026-03-21T05:30:00.000Z").getTime();
    const intervals = [
      { startMs: t0, endMs: t0 + 2 * 3_600_000 }, // 2h
      { startMs: t0 + 3_600_000, endMs: t0 + 3 * 3_600_000 }, // overlaps 1h -> merged 3h
      { startMs: t0 + 5 * 3_600_000, endMs: t0 + 6.5 * 3_600_000 }, // +1.5h
    ];

    expect(mergeTimestampIntervals(intervals)).toHaveLength(2);
    expect(sumMergedHours(intervals)).toBe(4.5);
  });
});

describe("activity entity deep links", () => {
  it("resolves valid routes and hides purged links", () => {
    expect(getEntityHref("PROJECT", "p-1", "CREATED")).toBe("/projects/p-1");
    expect(getEntityHref("TASK", "t-1", "UPDATED")).toBe("/tasks/t-1");
    expect(getEntityHref("EQUIPMENT", "e-1", "MOVEMENT_RECORDED")).toBe("/equipment/e-1");
    expect(getEntityHref("INVOICE", "i-1", "HANDOVER_OR_STATUS")).toBe("/invoices/i-1");
    expect(getEntityHref("SCHEDULE_EVENT", "s-1", "CREATED")).toBe("/daily");
    expect(getEntityHref("PROJECT", "p-1", "PURGED")).toBeNull();
  });
});
