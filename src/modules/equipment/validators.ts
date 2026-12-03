import { z } from "zod";
import { parseJalaliToUtc } from "@/lib/jalali";
import { normalizePersianInput, parseNormalizedInt } from "@/lib/persian";

export const EQUIPMENT_STATUS_VALUES = [
  "REGISTERED",
  "PENDING_INSPECTION",
  "IN_REPAIR",
  "WAITING_PARTS",
  "READY_FOR_DELIVERY",
  "DELIVERED",
  "RETURNED",
  "CANCELLED",
] as const;

export const equipmentSchema = z.object({
  trackingCode: z
    .string()
    .optional()
    .transform((v) => (v ? normalizePersianInput(v).toUpperCase() : ""))
    .pipe(z.string().max(40)),
  name: z
    .string()
    .transform(normalizePersianInput)
    .pipe(z.string().min(1, "نام تجهیز الزامی است.").max(150)),
  category: z
    .string()
    .optional()
    .transform((v) => (v ? normalizePersianInput(v) : ""))
    .pipe(z.string().max(80)),
  brand: z
    .string()
    .optional()
    .transform((v) => (v ? normalizePersianInput(v) : ""))
    .pipe(z.string().max(80)),
  model: z
    .string()
    .optional()
    .transform((v) => (v ? normalizePersianInput(v) : ""))
    .pipe(z.string().max(80)),
  serialNumber: z
    .string()
    .optional()
    .transform((v) => (v ? normalizePersianInput(v) : ""))
    .pipe(z.string().max(100)),
  quantity: z
    .union([z.number(), z.string()])
    .transform((v) =>
      typeof v === "number" ? Math.trunc(v) : (parseNormalizedInt(v) ?? 0)
    )
    .pipe(z.number().int().min(1, "تعداد باید حداقل ۱ باشد.").max(100000)),
  appearanceCondition: z
    .string()
    .optional()
    .transform((v) => (v ? normalizePersianInput(v) : ""))
    .pipe(z.string().max(300)),
  deliveredBy: z
    .string()
    .optional()
    .transform((v) => (v ? normalizePersianInput(v) : ""))
    .pipe(z.string().max(100)),
  receivedBy: z
    .string()
    .optional()
    .transform((v) => (v ? normalizePersianInput(v) : ""))
    .pipe(z.string().max(100)),
  receivedAt: z
    .string()
    .optional()
    .transform((v) => (v ? normalizePersianInput(v) : ""))
    .superRefine((val, ctx) => {
      if (val && !parseJalaliToUtc(val)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "تاریخ ورود معتبر نیست.",
        });
      }
    }),
  storageLocation: z
    .string()
    .optional()
    .transform((v) => (v ? normalizePersianInput(v) : ""))
    .pipe(z.string().max(150)),
  faultDescription: z
    .string()
    .optional()
    .transform((v) => (v ? normalizePersianInput(v) : ""))
    .pipe(z.string().max(2000)),
  status: z.enum(EQUIPMENT_STATUS_VALUES).default("REGISTERED"),
  projectId: z.string().uuid().optional().nullable(),
  taskId: z.string().uuid().optional().nullable(),
});

export const equipmentMovementSchema = z.object({
  equipmentId: z.string().uuid(),
  movementType: z
    .string()
    .transform(normalizePersianInput)
    .pipe(z.string().min(1, "نوع عملیات الزامی است.").max(60)),
  toStatus: z.enum(EQUIPMENT_STATUS_VALUES).optional(),
  toLocation: z
    .string()
    .optional()
    .transform((v) => (v ? normalizePersianInput(v) : ""))
    .pipe(z.string().max(150)),
  handoverPerson: z
    .string()
    .optional()
    .transform((v) => (v ? normalizePersianInput(v) : ""))
    .pipe(z.string().max(100)),
  notes: z
    .string()
    .optional()
    .transform((v) => (v ? normalizePersianInput(v) : ""))
    .pipe(z.string().max(1000)),
});

export type EquipmentInput = z.infer<typeof equipmentSchema>;
export type EquipmentMovementInput = z.infer<typeof equipmentMovementSchema>;
