import { z } from "zod";
import { parseJalaliToUtc } from "@/lib/jalali";
import { normalizePersianInput } from "@/lib/persian";

function optionalJalaliDateSchema(fieldName: string) {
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

export const projectSchema = z.object({
  code: z
    .string()
    .transform((v) => normalizePersianInput(v).toUpperCase())
    .pipe(z.string().min(1, "کد پروژه الزامی است.").max(40)),
  name: z
    .string()
    .transform(normalizePersianInput)
    .pipe(z.string().min(1, "نام پروژه الزامی است.").max(150)),
  clientName: z
    .string()
    .transform(normalizePersianInput)
    .pipe(z.string().min(1, "نام کارفرما یا مشتری الزامی است.").max(150)),
  projectType: z
    .string()
    .optional()
    .transform((v) => (v ? normalizePersianInput(v) : ""))
    .pipe(z.string().max(100)),
  address: z
    .string()
    .optional()
    .transform((v) => (v ? normalizePersianInput(v) : ""))
    .pipe(z.string().max(300)),
  description: z
    .string()
    .optional()
    .transform((v) => (v ? normalizePersianInput(v) : ""))
    .pipe(z.string().max(2000)),
  startDate: optionalJalaliDateSchema("تاریخ شروع"),
  expectedEndDate: optionalJalaliDateSchema("تاریخ پایان پیش‌بینی‌شده"),
  actualEndDate: optionalJalaliDateSchema("تاریخ پایان واقعی"),
  status: z.enum([
    "PLANNED",
    "ACTIVE",
    "PAUSED",
    "COMPLETED",
    "CANCELLED",
    "ARCHIVED",
  ]),
  priority: z.enum(["URGENT", "HIGH", "MEDIUM", "LOW"]),
});

export type ProjectInput = z.infer<typeof projectSchema>;
