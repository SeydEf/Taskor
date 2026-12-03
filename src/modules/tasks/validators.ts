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

export const taskSchema = z.object({
  title: z
    .string()
    .transform(normalizePersianInput)
    .pipe(z.string().min(1, "عنوان تسک الزامی است.").max(200)),
  description: z
    .string()
    .optional()
    .transform((v) => (v ? normalizePersianInput(v) : ""))
    .pipe(z.string().max(4000)),
  projectId: z.string().uuid("انتخاب پروژه الزامی است."),
  teamId: z.string().uuid().optional().nullable(),
  statusId: z.string().uuid().optional(),
  priority: z.enum(["URGENT", "HIGH", "MEDIUM", "LOW"]).default("MEDIUM"),
  color: z
    .string()
    .optional()
    .transform((v) => (v ? v.trim() : ""))
    .pipe(
      z
        .string()
        .refine(
          (v) => v === "" || /^#[0-9a-fA-F]{6}$/.test(v),
          "کد رنگ نامعتبر است."
        )
    ),
  location: z
    .string()
    .optional()
    .transform((v) => (v ? normalizePersianInput(v) : ""))
    .pipe(z.string().max(250)),
  startDate: optionalJalaliDateSchema("تاریخ شروع"),
  deadline: optionalJalaliDateSchema("مهلت انجام (Deadline)"),
  assigneeIds: z
    .array(z.string().uuid())
    .transform((ids) => Array.from(new Set(ids))),
});

export const moveTaskSchema = z.object({
  taskId: z.string().uuid(),
  targetStatusId: z.string().uuid(),
  targetIndex: z.number().int().min(0),
});

export const updateTaskStatusColumnSchema = z.object({
  id: z.string().uuid(),
  name: z
    .string()
    .transform(normalizePersianInput)
    .pipe(z.string().min(1, "نام ستون الزامی است.").max(50)),
  color: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/, "رنگ نامعتبر است."),
});

export type TaskInput = z.infer<typeof taskSchema>;
export type MoveTaskInput = z.infer<typeof moveTaskSchema>;
