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

export const SPLIT_QUANTITY_LIMIT = 50;

export const equipmentUnitSchema = z.object({
  serialNumber: z
    .string()
    .optional()
    .transform((v) => (v ? normalizePersianInput(v) : ""))
    .pipe(z.string().max(100)),
  status: z.enum(EQUIPMENT_STATUS_VALUES).default("REGISTERED"),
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
  storageLocation: z
    .string()
    .optional()
    .transform((v) => (v ? normalizePersianInput(v) : ""))
    .pipe(z.string().max(150)),
});

export const equipmentSchema = equipmentUnitSchema.extend({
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
  faultDescription: z
    .string()
    .optional()
    .transform((v) => (v ? normalizePersianInput(v) : ""))
    .pipe(z.string().max(2000)),
  projectId: z.string().uuid().optional().nullable(),
  taskId: z.string().uuid().optional().nullable(),
});

export const equipmentBatchItemSchema = equipmentSchema
  .omit({
    serialNumber: true,
    status: true,
    receivedAt: true,
    deliveredBy: true,
    receivedBy: true,
    storageLocation: true,
  })
  .extend({
    isBulk: z.boolean().default(false),
    units: z.array(equipmentUnitSchema).min(1, "حداقل یک واحد الزامی است."),
  })
  .superRefine((item, ctx) => {
    if (!item.isBulk && item.quantity > SPLIT_QUANTITY_LIMIT) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `در حالت تفکیک واحدها حداکثر ${SPLIT_QUANTITY_LIMIT} عدد مجاز است؛ برای تعداد بیشتر گزینه «ثبت تعدادی/یکجا» را فعال کنید.`,
      });
    }
    if (!item.isBulk && item.units.length !== item.quantity) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "تعداد ردیف‌های مشخصات واحد باید برابر با تعداد تجهیز باشد.",
      });
    }
    if (item.isBulk && item.units.length !== 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "در حالت ثبت تعدادی یکجا فقط یک ردیف مشخصات مجاز است.",
      });
    }
  });

export const equipmentBatchSchema = z
  .array(equipmentBatchItemSchema)
  .min(1, "حداقل یک تجهیز برای ثبت لازم است.")
  .max(30, "حداکثر ۳۰ تجهیز هم‌زمان در یک فرم قابل ثبت است.");

export const equipmentExtraUnitsSchema = z
  .array(equipmentUnitSchema)
  .max(SPLIT_QUANTITY_LIMIT, `حداکثر ${SPLIT_QUANTITY_LIMIT} واحد جدید هم‌زمان قابل اضافه کردن است.`);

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
  deliveredBy: z
    .string()
    .optional()
    .transform((v) => (v ? normalizePersianInput(v) : ""))
    .pipe(z.string().max(100)),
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

export type EquipmentUnitInput = z.infer<typeof equipmentUnitSchema>;
export type EquipmentInput = z.infer<typeof equipmentSchema>;
export type EquipmentBatchItemInput = z.infer<typeof equipmentBatchItemSchema>;
export type EquipmentMovementInput = z.infer<typeof equipmentMovementSchema>;
