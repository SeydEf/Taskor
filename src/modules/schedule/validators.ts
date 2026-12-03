import { z } from "zod";
import { timeStringToMinutes } from "@/lib/labels";
import { parseJalaliToUtc } from "@/lib/jalali";
import { normalizePersianInput } from "@/lib/persian";

export const scheduleEventSchema = z
  .object({
    title: z
      .string()
      .transform(normalizePersianInput)
      .pipe(z.string().min(1, "عنوان برنامه الزامی است.").max(200)),
    description: z
      .string()
      .optional()
      .transform((v) => (v ? normalizePersianInput(v) : ""))
      .pipe(z.string().max(2000)),
    projectId: z.string().uuid().optional().nullable(),
    taskId: z.string().uuid().optional().nullable(),
    teamId: z.string().uuid().optional().nullable(),
    location: z
      .string()
      .optional()
      .transform((v) => (v ? normalizePersianInput(v) : ""))
      .pipe(z.string().max(250)),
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
    assigneeIds: z
      .array(z.string().uuid())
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

export type ScheduleEventInput = z.infer<typeof scheduleEventSchema>;
