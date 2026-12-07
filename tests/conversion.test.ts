import { describe, expect, it } from "vitest";
import {
  convertScheduleToTaskSchema,
  convertTaskToScheduleSchema,
} from "@/modules/conversion/validators";
import { scheduleEventSchema } from "@/modules/schedule/validators";

describe("conversion and decoupled schedule schemas", () => {
  const validId = "11111111-1111-4111-8111-111111111111";
  const validProjectId = "22222222-2222-4222-8222-222222222222";

  it("validates task-to-schedule conversion with Persian digits and priority/color", () => {
    const ok = convertTaskToScheduleSchema.safeParse({
      taskId: validId,
      eventDate: "۱۴۰۵/۰۹/۲۰",
      hasTime: true,
      startTime: "۰۹:۰۰",
      endTime: "۱۱:۰۰",
      status: "PLANNED",
      priority: "HIGH",
      color: "#2563eb",
      assigneeIds: [validId, validProjectId, validId],
    });
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data.assigneeIds).toEqual([validId, validProjectId]);
    }

    const invalidTime = convertTaskToScheduleSchema.safeParse({
      taskId: validId,
      eventDate: "1405/09/20",
      hasTime: true,
      startTime: "15:00",
      endTime: "14:00",
    });
    expect(invalidTime.success).toBe(false);
  });

  it("requires projectId when converting schedule event to task", () => {
    const missingProject = convertScheduleToTaskSchema.safeParse({
      eventId: validId,
      projectId: "",
      priority: "MEDIUM",
    });
    expect(missingProject.success).toBe(false);

    const valid = convertScheduleToTaskSchema.safeParse({
      eventId: validId,
      projectId: validProjectId,
      priority: "URGENT",
      color: "#ef4444",
      startDate: "۱۴۰۵/۰۹/۲۰",
      deadline: "",
    });
    expect(valid.success).toBe(true);
  });

  it("accepts priority and color on scheduleEventSchema", () => {
    const res = scheduleEventSchema.safeParse({
      title: "عملیات مستقل",
      eventDate: "1405/09/20",
      hasTime: false,
      priority: "HIGH",
      color: "#10b981",
      assigneeIds: [],
    });
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.priority).toBe("HIGH");
      expect(res.data.color).toBe("#10b981");
    }
  });
});
