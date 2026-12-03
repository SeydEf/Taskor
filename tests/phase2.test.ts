import { describe, expect, it } from "vitest";
import {
  MAX_UPLOAD_BYTES,
  resolveSafeStoragePath,
  validateUploadFile,
} from "@/lib/storage";
import { employeeSchema, teamSchema } from "@/modules/people/validators";
import { projectSchema } from "@/modules/projects/validators";

describe("people and team validators", () => {
  it("normalizes Persian work hours and deduplicates working days", () => {
    const parsed = employeeSchema.safeParse({
      firstName: "علي",
      lastName: "رضايي",
      phone: "۰۹۱۲۳۴۵۶۷۸۹",
      workingDays: [6, 0, 0, 1, 2, 3],
      workStart: "۰۸:۰۰",
      workEnd: "۱۷:۳۰",
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.firstName).toBe("علی");
      expect(parsed.data.phone).toBe("09123456789");
      expect(parsed.data.workingDays).toEqual([6, 0, 1, 2, 3]);
      expect(parsed.data.workStart).toBe("08:00");
      expect(parsed.data.workEnd).toBe("17:30");
    }
  });

  it("rejects inverted work hours or empty working days", () => {
    const badHours = employeeSchema.safeParse({
      firstName: "علی",
      lastName: "رضایی",
      workingDays: [6],
      workStart: "18:00",
      workEnd: "08:00",
    });
    expect(badHours.success).toBe(false);

    const noDays = employeeSchema.safeParse({
      firstName: "علی",
      lastName: "رضایی",
      workingDays: [],
      workStart: "08:00",
      workEnd: "17:00",
    });
    expect(noDays.success).toBe(false);
  });

  it("deduplicates team member UUIDs", () => {
    const id = "11111111-1111-4111-8111-111111111111";
    const parsed = teamSchema.safeParse({
      name: "تیم نصب",
      memberIds: [id, id],
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.memberIds).toEqual([id]);
    }
  });
});

describe("project validators", () => {
  it("validates Jalali dates and normalizes project code", () => {
    const valid = projectSchema.safeParse({
      code: "prj-1405-01",
      name: "پروژه شبکه",
      clientName: "شرکت الف",
      startDate: "۱۴۰۵/۰۱/۱۰",
      expectedEndDate: "1405/03/20",
      status: "ACTIVE",
      priority: "HIGH",
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.code).toBe("PRJ-1405-01");
      expect(valid.data.startDate).toBe("1405/01/10");
    }

    const invalidDate = projectSchema.safeParse({
      code: "PRJ-2",
      name: "تست",
      clientName: "کارفرما",
      startDate: "1405/13/99",
      status: "PLANNED",
      priority: "LOW",
    });
    expect(invalidDate.success).toBe(false);
  });
});

describe("attachment storage safety", () => {
  it("validates allowed MIME types and max file size", () => {
    expect(
      validateUploadFile({
        name: "invoice.pdf",
        size: 1024,
        type: "application/pdf",
      }).ok
    ).toBe(true);

    expect(
      validateUploadFile({
        name: "malware.exe",
        size: 1024,
        type: "application/x-msdownload",
      }).ok
    ).toBe(false);

    expect(
      validateUploadFile({
        name: "huge.png",
        size: MAX_UPLOAD_BYTES + 1,
        type: "image/png",
      }).ok
    ).toBe(false);
  });

  it("blocks path traversal in storage keys", () => {
    expect(() => resolveSafeStoragePath("../../etc/passwd")).toThrow();
    expect(() => resolveSafeStoragePath("subdir/file.png")).toThrow();
    expect(resolveSafeStoragePath("abc-123.pdf")).toContain("abc-123.pdf");
  });
});
