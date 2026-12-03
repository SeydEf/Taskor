import { describe, expect, it } from "vitest";
import {
  formatJalaliDate,
  formatTehranTime,
  getTehranDayBounds,
  parseJalaliToUtc,
} from "@/lib/jalali";
import {
  formatToman,
  normalizePersianInput,
  parseNormalizedInt,
  toPersianDigits,
} from "@/lib/persian";

describe("persian utilities", () => {
  it("normalizes Persian and Arabic digits and letters", () => {
    expect(normalizePersianInput("۱۲۳٤٥٦ كيك")).toBe("123456 کیک");
  });

  it("formats Persian digits and Toman amounts", () => {
    expect(toPersianDigits("1405/09/12")).toBe("۱۴۰۵/۰۹/۱۲");
    expect(formatToman(1250000)).toContain("تومان");
    expect(parseNormalizedInt("۱٬۲۵۰٬۰۰۰")).toBe(1250000);
    expect(parseNormalizedInt("abc")).toBeNull();
  });
});

describe("jalali and Asia/Tehran conversions", () => {
  it("converts Jalali midnight in Tehran to exact UTC and back", () => {
    // 1405/01/01 00:00 Tehran = 2026-03-21 00:00 +03:30 = 2026-03-20T20:30:00.000Z
    const utc = parseJalaliToUtc("۱۴۰۵/۰۱/۰۱", "۰۰:۰۰");
    expect(utc).not.toBeNull();
    expect(utc!.toISOString()).toBe("2026-03-20T20:30:00.000Z");
    expect(formatJalaliDate(utc!)).toBe("۱۴۰۵/۰۱/۰۱");
    expect(formatTehranTime(utc!)).toBe("۰۰:۰۰");
  });

  it("computes exact Tehran day bounds across UTC midnight", () => {
    // 2026-03-20T21:00:00Z is already 1405/01/01 00:30 in Tehran
    const instant = new Date("2026-03-20T21:00:00.000Z");
    const { start, end } = getTehranDayBounds(instant);

    expect(start.toISOString()).toBe("2026-03-20T20:30:00.000Z");
    expect(end.toISOString()).toBe("2026-03-21T20:29:59.999Z");
    expect(formatJalaliDate(start)).toBe("۱۴۰۵/۰۱/۰۱");
    expect(formatJalaliDate(end)).toBe("۱۴۰۵/۰۱/۰۱");
  });

  it("rejects invalid Jalali dates and times", () => {
    expect(parseJalaliToUtc("1405/13/01", "10:00")).toBeNull();
    expect(parseJalaliToUtc("1405/01/01", "25:00")).toBeNull();
  });
});
