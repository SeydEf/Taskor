import { describe, expect, it } from "vitest";
import {
  EQUIPMENT_EXPORT_OPTIONS,
  getExportOptions,
  resolveSelectedColumns,
} from "@/lib/export-columns";

describe("export column selection and ordering", () => {
  const sampleCols = [
    { key: "trackingCode", header: "کد", getValue: () => "EQ-1" },
    { key: "name", header: "نام", getValue: () => "سوئیچ" },
    { key: "deliveredBy", header: "تحویل‌دهنده", getValue: () => "علی" },
  ];

  it("filters and reorders columns according to cols parameter", () => {
    const picked = resolveSelectedColumns(sampleCols, "deliveredBy,trackingCode");
    expect(picked.map((c) => c.key)).toEqual(["deliveredBy", "trackingCode"]);
  });

  it("falls back to defaultKeys when cols is absent or invalid", () => {
    const picked = resolveSelectedColumns(sampleCols, "", ["trackingCode", "name"]);
    expect(picked.map((c) => c.key)).toEqual(["trackingCode", "name"]);

    const invalidFallback = resolveSelectedColumns(
      sampleCols,
      "unknown_col",
      ["name"]
    );
    expect(invalidFallback.map((c) => c.key)).toEqual(["name"]);
  });

  it("returns distinct storage keys and options per entity/tab", () => {
    const eq = getExportOptions("equipment");
    expect(eq.options).toEqual(EQUIPMENT_EXPORT_OPTIONS);
    expect(eq.storageKey).toBe("export-cols:equipment");

    const repProj = getExportOptions("reports", "projects");
    const repInv = getExportOptions("reports", "invoices");
    expect(repProj.storageKey).not.toBe(repInv.storageKey);
    expect(repProj.options.some((o) => o.key === "clientName")).toBe(true);
  });
});
