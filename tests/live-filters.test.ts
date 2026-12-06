import { describe, expect, it } from "vitest";
import { buildFilterUrl, hasAnyActiveFilter } from "@/lib/use-live-filters";

describe("live filter URL builder", () => {
  it("builds URLs omitting empty and default values while preserving fixed params", () => {
    const url = buildFilterUrl(
      "/tasks",
      { q: "سوئیچ", priority: "ALL", overdue: true, unassigned: false },
      { view: "kanban" },
      { priority: "ALL", overdue: false, unassigned: false }
    );
    expect(url).toBe("/tasks?view=kanban&q=%D8%B3%D9%88%D8%A6%DB%8C%DA%86&overdue=1");

    const empty = buildFilterUrl(
      "/tasks",
      { q: "", priority: "ALL", overdue: false },
      undefined,
      { priority: "ALL", overdue: false }
    );
    expect(empty).toBe("/tasks");
  });

  it("detects active filters against defaults", () => {
    expect(
      hasAnyActiveFilter(
        { q: "", status: "ALL", sortBy: "receivedAt" },
        { status: "ALL", sortBy: "receivedAt" }
      )
    ).toBe(false);

    expect(
      hasAnyActiveFilter(
        { q: "تست", status: "ALL", sortBy: "receivedAt" },
        { status: "ALL", sortBy: "receivedAt" }
      )
    ).toBe(true);
  });
});
