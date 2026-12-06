import { describe, expect, it } from "vitest";
import { filterSearchableOptions } from "@/components/ui/SearchableSelect";

const PROJECTS = [
  { id: "1", label: "نصب دوربین سوله (PRJ-102)" },
  { id: "2", label: "تجهیز شبکه ساختمان مرکزی (PRJ-205)" },
  { id: "3", label: "پشتیبانی سرور کیوسک (PRJ-309)" },
];

describe("filterSearchableOptions", () => {
  it("returns all options when query is empty", () => {
    expect(filterSearchableOptions(PROJECTS, "   ")).toHaveLength(3);
  });

  it("matches case-insensitively and normalizes Persian/Arabic characters and digits", () => {
    expect(filterSearchableOptions(PROJECTS, "prj-102")).toEqual([PROJECTS[0]]);
    expect(filterSearchableOptions(PROJECTS, "۱۰۲")).toEqual([PROJECTS[0]]);
    expect(filterSearchableOptions(PROJECTS, "كيوسك")).toEqual([PROJECTS[2]]);
  });

  it("supports multi-token search across name and code", () => {
    expect(filterSearchableOptions(PROJECTS, "شبکه ۲۰۵")).toEqual([PROJECTS[1]]);
    expect(filterSearchableOptions(PROJECTS, "سوله ۳")).toEqual([]);
  });
});
