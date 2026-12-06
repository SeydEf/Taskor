import { describe, expect, it } from "vitest";
import {
  getSmartBackLabel,
  pushNavStackEntry,
  resolveSmartBackTarget,
} from "@/lib/nav-history";

describe("smart navigation history helpers", () => {
  it("replaces top entry when only query params on same pathname change", () => {
    const s1 = pushNavStackEntry([], {
      pathname: "/calendar",
      url: "/calendar?view=week",
    });
    const s2 = pushNavStackEntry(s1, {
      pathname: "/calendar",
      url: "/calendar?view=month&date=1405/09/16",
    });
    expect(s2).toEqual([
      { pathname: "/calendar", url: "/calendar?view=month&date=1405/09/16" },
    ]);
  });

  it("resolves nearest parent route with query string and skips current detail route", () => {
    const stack = [
      { pathname: "/calendar", url: "/calendar?view=week&date=1405/09/16" },
      { pathname: "/schedule/ev-1", url: "/schedule/ev-1" },
    ];
    const target = resolveSmartBackTarget(stack, "/schedule/ev-1");
    expect(target).toEqual({
      index: 0,
      entry: {
        pathname: "/calendar",
        url: "/calendar?view=week&date=1405/09/16",
      },
    });
    expect(getSmartBackLabel(target!.entry.url, "بازگشت به برنامه روزانه")).toBe(
      "بازگشت به تقویم شمسی"
    );
  });

  it("prunes deleted source path when converting across detail pages", () => {
    const stack = [
      { pathname: "/projects/p-1", url: "/projects/p-1" },
      { pathname: "/tasks/t-1", url: "/tasks/t-1" },
    ];
    const next = pushNavStackEntry(
      stack,
      { pathname: "/schedule/ev-2", url: "/schedule/ev-2" },
      "/tasks/t-1"
    );
    expect(next.map((x) => x.pathname)).toEqual([
      "/projects/p-1",
      "/schedule/ev-2",
    ]);
    const target = resolveSmartBackTarget(next, "/schedule/ev-2");
    expect(target?.entry.url).toBe("/projects/p-1");
    expect(getSmartBackLabel(target!.entry.url, "بازگشت")).toBe(
      "بازگشت به جزئیات پروژه"
    );
  });
});
