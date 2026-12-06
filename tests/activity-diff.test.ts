import { describe, expect, it } from "vitest";
import { getChangedFields } from "@/modules/activity/diff";

describe("getChangedFields", () => {
  it("detects changed equipment fields and formats enum labels", () => {
    const changes = getChangedFields(
      "EQUIPMENT",
      {
        id: "eq-1",
        name: "سوییچ",
        status: "REGISTERED",
        storageLocation: "انبار",
        serialNumber: null,
        quantity: 1,
      },
      {
        id: "eq-1",
        name: "سوییچ ۲۴ پورت",
        status: "IN_REPAIR",
        storageLocation: "انبار",
        serialNumber: "",
        quantity: 1,
      }
    );

    expect(changes.map((c) => c.key)).toEqual(["name", "status"]);
    expect(changes[0].label).toBe("نام تجهیز");
    expect(changes[1]).toEqual({
      key: "status",
      label: "وضعیت فعلی",
      oldValueLabel: "ثبت‌شده",
      newValueLabel: "در حال تعمیر",
    });
  });

  it("ignores array order changes and resolves lookup labels for tasks", () => {
    const changes = getChangedFields(
      "TASK",
      {
        id: "t-1",
        title: "نصب دوربین",
        priority: "MEDIUM",
        assigneeIds: ["e2", "e1"],
        projectId: "p1",
      },
      {
        id: "t-1",
        title: "نصب دوربین",
        priority: "HIGH",
        assigneeIds: ["e1", "e2"],
        projectId: "p2",
      },
      {
        projects: [
          { id: "p1", label: "پروژه الف (P1)" },
          { id: "p2", label: "پروژه ب (P2)" },
        ],
        employees: [
          { id: "e1", label: "علی" },
          { id: "e2", label: "رضا" },
        ],
      }
    );

    expect(changes).toEqual([
      {
        key: "priority",
        label: "اولویت",
        oldValueLabel: "متوسط",
        newValueLabel: "بالا",
      },
      {
        key: "projectId",
        label: "پروژه",
        oldValueLabel: "پروژه الف (P1)",
        newValueLabel: "پروژه ب (P2)",
      },
    ]);
  });

  it("formats invoice amounts and returns empty for missing snapshots", () => {
    expect(getChangedFields("PROJECT", null, { name: "x" })).toEqual([]);
    const invChanges = getChangedFields(
      "INVOICE",
      { amount: "1000000", status: "INITIAL" },
      { amount: "2500000", status: "APPROVED" }
    );
    expect(invChanges).toHaveLength(2);
    expect(invChanges[0].label).toBe("مبلغ");
    expect(invChanges[0].oldValueLabel).toContain("تومان");
    expect(invChanges[1].newValueLabel).toBe("تأییدشده");
  });
});
