import { z } from "zod";
import { timeStringToMinutes } from "@/lib/labels";
import { normalizePersianInput } from "@/lib/persian";

export const employeeSchema = z
  .object({
    firstName: z
      .string()
      .transform(normalizePersianInput)
      .pipe(z.string().min(1, "نام الزامی است.").max(80)),
    lastName: z
      .string()
      .transform(normalizePersianInput)
      .pipe(z.string().min(1, "نام خانوادگی الزامی است.").max(80)),
    phone: z
      .string()
      .optional()
      .transform((v) => (v ? normalizePersianInput(v) : ""))
      .pipe(z.string().max(30)),
    jobTitle: z
      .string()
      .optional()
      .transform((v) => (v ? normalizePersianInput(v) : ""))
      .pipe(z.string().max(100)),
    notes: z
      .string()
      .optional()
      .transform((v) => (v ? normalizePersianInput(v) : ""))
      .pipe(z.string().max(1000)),
    isActive: z.boolean().default(true),
    workingDays: z
      .array(z.number().int().min(0).max(6))
      .transform((days) => Array.from(new Set(days)))
      .pipe(z.array(z.number()).min(1, "حداقل یک روز کاری انتخاب کنید.")),
    workStart: z.string().transform(normalizePersianInput),
    workEnd: z.string().transform(normalizePersianInput),
  })
  .superRefine((data, ctx) => {
    const startMin = timeStringToMinutes(data.workStart);
    const endMin = timeStringToMinutes(data.workEnd);
    if (startMin === null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "ساعت شروع کار نامعتبر است.",
        path: ["workStart"],
      });
    }
    if (endMin === null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "ساعت پایان کار نامعتبر است.",
        path: ["workEnd"],
      });
    }
    if (startMin !== null && endMin !== null && endMin <= startMin) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "ساعت پایان کار باید بعد از ساعت شروع باشد.",
        path: ["workEnd"],
      });
    }
  });

export const teamSchema = z.object({
  name: z
    .string()
    .transform(normalizePersianInput)
    .pipe(z.string().min(1, "نام تیم الزامی است.").max(100)),
  description: z
    .string()
    .optional()
    .transform((v) => (v ? normalizePersianInput(v) : ""))
    .pipe(z.string().max(500)),
  leadId: z.string().uuid().optional().nullable(),
  memberIds: z
    .array(z.string().uuid())
    .transform((ids) => Array.from(new Set(ids))),
});

export type EmployeeInput = z.infer<typeof employeeSchema>;
export type TeamInput = z.infer<typeof teamSchema>;
