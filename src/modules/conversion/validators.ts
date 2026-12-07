import { z } from "zod";
import { timeStringToMinutes } from "@/lib/labels";
import { parseJalaliToUtc } from "@/lib/jalali";
import { normalizePersianInput } from "@/lib/persian";

const colorField = z
  .string()
  .optional()
  .transform((v) => (v ? v.trim() : ""))
  .pipe(
    z
      .string()
      .refine((v) => v === "" || /^#[0-9a-fA-F]{6}$/.test(v), "کد رنگ نامعتبر است.")
  );

function optionalJalaliSchema(fieldName: string) {
  return z
    .string()
    .optional()
    .transform((v) => (v ? normalizePersianInput(v) : ""))
    .superRefine((val, ctx) => {
      if (val && !parseJalaliToUtc(val)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `${fieldName} معتبر نیست.`,
        });
      }
    });
}

export const convertTaskToScheduleSchema = z
  .object({
    taskId: z.string().uuid(),
    eventDate: z
      .string()
      .transform(normalizePersianInput)
      .refine((v) => Boolean(parseJalaliToUtc(v, "00:00")), "تاریخ برنامه معتبر نیست."),
    hasTime: z.boolean().default(true),
    startTime: z
      .string()
      .optional()
      .transform((v) => (v ? normalizePersianInput(v) : "")),
    endTime: z
      .string()
      .optional()
      .transform((v) => (v ? normalizePersianInput(v) : "")),
    status: z
      .enum(["PLANNED", "IN_PROGRESS", "COMPLETED", "CANCELLED"])
      .default("PLANNED"),
    priority: z.enum(["URGENT", "HIGH", "MEDIUM", "LOW"]).default("MEDIUM"),
    color: colorField,
    assigneeIds: z
      .array(z.string().uuid())
      .default([])
      .transform((ids) => Array.from(new Set(ids))),
    confirmConflictOverride: z.boolean().default(false),
    overrideConflictNote: z
      .string()
      .optional()
      .transform((v) => (v ? normalizePersianInput(v) : ""))
      .pipe(z.string().max(500)),
  })
  .superRefine((data, ctx) => {
    if (!data.hasTime) return;
    const sMin = timeStringToMinutes(data.startTime ?? "");
    const eMin = timeStringToMinutes(data.endTime ?? "");
    if (sMin === null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "ساعت شروع معتبر نیست.",
        path: ["startTime"],
      });
    }
    if (eMin === null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "ساعت پایان معتبر نیست.",
        path: ["endTime"],
      });
    }
    if (sMin !== null && eMin !== null && eMin <= sMin) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "ساعت پایان باید بعد از ساعت شروع باشد.",
        path: ["endTime"],
      });
    }
  });

export const convertScheduleToTaskSchema = z.object({
  eventId: z.string().uuid(),
  projectId: z.string().uuid("انتخاب پروژه برای تسک الزامی است."),
  statusId: z.string().uuid().optional().or(z.literal("")),
  priority: z.enum(["URGENT", "HIGH", "MEDIUM", "LOW"]).default("MEDIUM"),
  color: colorField,
  assigneeIds: z
    .array(z.string().uuid())
    .default([])
    .transform((ids) => Array.from(new Set(ids))),
  startDate: optionalJalaliSchema("تاریخ شروع"),
  deadline: optionalJalaliSchema("مهلت انجام"),
});

export type ConvertTaskToScheduleInput = z.infer<typeof convertTaskToScheduleSchema>;
export type ConvertScheduleToTaskInput = z.infer<typeof convertScheduleToTaskSchema>;
