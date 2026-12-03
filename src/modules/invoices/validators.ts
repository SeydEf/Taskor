import { z } from "zod";
import { parseJalaliToUtc } from "@/lib/jalali";
import { normalizePersianInput } from "@/lib/persian";

export const INVOICE_STATUS_VALUES = [
  "INITIAL",
  "PENDING_REVIEW",
  "APPROVED",
  "WAITING_COMMERCE",
  "HANDED_TO_COMMERCE",
  "WAITING_ACCOUNTING",
  "HANDED_TO_ACCOUNTING",
  "NEEDS_CORRECTION",
  "ARCHIVED",
] as const;

function optionalJalali(label: string) {
  return z
    .string()
    .optional()
    .transform((v) => (v ? normalizePersianInput(v) : ""))
    .superRefine((val, ctx) => {
      if (val && !parseJalaliToUtc(val)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `${label} معتبر نیست.`,
        });
      }
    });
}

export function parseIntegerToman(raw: string | number | bigint): bigint | null {
  if (typeof raw === "bigint") return raw >= 0n ? raw : null;
  if (typeof raw === "number") {
    return Number.isSafeInteger(raw) && raw >= 0 ? BigInt(raw) : null;
  }
  const cleaned = normalizePersianInput(raw).replace(/[,٬\s]/g, "");
  if (!/^\d+$/.test(cleaned)) return null;
  try {
    return BigInt(cleaned);
  } catch {
    return null;
  }
}

export const invoiceSchema = z
  .object({
    invoiceNumber: z
      .string()
      .transform(normalizePersianInput)
      .pipe(z.string().min(1, "شماره فاکتور الزامی است.").max(60)),
    vendor: z
      .string()
      .transform(normalizePersianInput)
      .pipe(z.string().min(1, "نام فروشنده الزامی است.").max(150)),
    deliveredBy: z
      .string()
      .optional()
      .transform((v) => (v ? normalizePersianInput(v) : ""))
      .pipe(z.string().max(100)),
    issuedAt: optionalJalali("تاریخ صدور"),
    receivedAt: optionalJalali("تاریخ دریافت"),
    amountRaw: z.string(),
    currency: z
      .string()
      .optional()
      .transform((v) => (v ? normalizePersianInput(v) : "TOMAN"))
      .pipe(z.string().min(1).max(20)),
    category: z
      .string()
      .optional()
      .transform((v) => (v ? normalizePersianInput(v) : ""))
      .pipe(z.string().max(100)),
    description: z
      .string()
      .optional()
      .transform((v) => (v ? normalizePersianInput(v) : ""))
      .pipe(z.string().max(2000)),
    managerNotes: z
      .string()
      .optional()
      .transform((v) => (v ? normalizePersianInput(v) : ""))
      .pipe(z.string().max(2000)),
    handedToCommerceAt: optionalJalali("تاریخ تحویل به بازرگانی"),
    commerceReceiver: z
      .string()
      .optional()
      .transform((v) => (v ? normalizePersianInput(v) : ""))
      .pipe(z.string().max(100)),
    handedToAccountingAt: optionalJalali("تاریخ تحویل به حسابداری"),
    accountingReceiver: z
      .string()
      .optional()
      .transform((v) => (v ? normalizePersianInput(v) : ""))
      .pipe(z.string().max(100)),
    status: z.enum(INVOICE_STATUS_VALUES).default("INITIAL"),
    projectId: z.string().uuid().optional().nullable(),
  })
  .superRefine((data, ctx) => {
    if (parseIntegerToman(data.amountRaw) === null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "مبلغ فاکتور باید عدد صحیح معتبر باشد.",
        path: ["amountRaw"],
      });
    }
  });

export const invoiceTransitionSchema = z.object({
  invoiceId: z.string().uuid(),
  status: z.enum(INVOICE_STATUS_VALUES),
  receiverName: z
    .string()
    .optional()
    .transform((v) => (v ? normalizePersianInput(v) : ""))
    .pipe(z.string().max(100)),
  handoverDate: optionalJalali("تاریخ تحویل"),
  notes: z
    .string()
    .optional()
    .transform((v) => (v ? normalizePersianInput(v) : ""))
    .pipe(z.string().max(1000)),
});

export type InvoiceInput = z.infer<typeof invoiceSchema>;
export type InvoiceTransitionInput = z.infer<typeof invoiceTransitionSchema>;
