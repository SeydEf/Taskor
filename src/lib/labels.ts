import type {
  EntityType,
  EquipmentStatus,
  InvoiceStatus,
  Priority,
  ProjectStatus,
  ScheduleStatus,
} from "@prisma/client";

export const EQUIPMENT_STATUS_LABELS: Record<
  EquipmentStatus,
  { label: string; className: string }
> = {
  REGISTERED: {
    label: "ثبت‌شده",
    className: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
  },
  PENDING_INSPECTION: {
    label: "در انتظار بررسی",
    className: "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
  },
  IN_REPAIR: {
    label: "در حال تعمیر",
    className: "bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300",
  },
  WAITING_PARTS: {
    label: "در انتظار قطعه",
    className: "bg-orange-100 text-orange-700 dark:bg-orange-500/15 dark:text-orange-300",
  },
  READY_FOR_DELIVERY: {
    label: "آماده تحویل",
    className: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  },
  DELIVERED: {
    label: "تحویل داده‌شده",
    className: "bg-teal-100 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300",
  },
  RETURNED: {
    label: "مرجوع‌شده",
    className: "bg-purple-100 text-purple-700 dark:bg-purple-500/15 dark:text-purple-300",
  },
  CANCELLED: {
    label: "لغوشده",
    className: "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300",
  },
};

export const INVOICE_STATUS_LABELS: Record<
  InvoiceStatus,
  { label: string; className: string }
> = {
  INITIAL: {
    label: "ثبت اولیه",
    className: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
  },
  PENDING_REVIEW: {
    label: "در انتظار بررسی",
    className: "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
  },
  APPROVED: {
    label: "تأییدشده",
    className: "bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300",
  },
  WAITING_COMMERCE: {
    label: "در انتظار بازرگانی",
    className: "bg-orange-100 text-orange-700 dark:bg-orange-500/15 dark:text-orange-300",
  },
  HANDED_TO_COMMERCE: {
    label: "تحویل‌شده به بازرگانی",
    className: "bg-indigo-100 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300",
  },
  WAITING_ACCOUNTING: {
    label: "در انتظار حسابداری",
    className: "bg-cyan-100 text-cyan-700 dark:bg-cyan-500/15 dark:text-cyan-300",
  },
  HANDED_TO_ACCOUNTING: {
    label: "تحویل‌شده به حسابداری",
    className: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  },
  NEEDS_CORRECTION: {
    label: "نیازمند اصلاح",
    className: "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300",
  },
  ARCHIVED: {
    label: "بایگانی‌شده",
    className: "bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-400",
  },
};

export const SCHEDULE_STATUS_LABELS: Record<
  ScheduleStatus,
  { label: string; className: string }
> = {
  PLANNED: {
    label: "برنامه‌ریزی‌شده",
    className: "bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300",
  },
  IN_PROGRESS: {
    label: "در حال اجرا",
    className: "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
  },
  COMPLETED: {
    label: "انجام‌شده",
    className: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  },
  CANCELLED: {
    label: "لغوشده",
    className: "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400",
  },
};

export const TASK_COLOR_PRESETS = [
  { value: "", label: "بدون رنگ" },
  { value: "#2563eb", label: "آبی" },
  { value: "#10b981", label: "سبز" },
  { value: "#f59e0b", label: "نارنجی" },
  { value: "#ef4444", label: "قرمز" },
  { value: "#8b5cf6", label: "بنفش" },
] as const;

export const PRIORITY_LABELS: Record<Priority, { label: string; className: string }> = {
  URGENT: {
    label: "فوری",
    className: "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300",
  },
  HIGH: {
    label: "بالا",
    className: "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
  },
  MEDIUM: {
    label: "متوسط",
    className: "bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300",
  },
  LOW: {
    label: "پایین",
    className: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
  },
};

export const PROJECT_STATUS_LABELS: Record<
  ProjectStatus,
  { label: string; className: string }
> = {
  PLANNED: {
    label: "برنامه‌ریزی‌شده",
    className: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
  },
  ACTIVE: {
    label: "فعال",
    className: "bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300",
  },
  PAUSED: {
    label: "متوقف‌شده",
    className: "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
  },
  COMPLETED: {
    label: "تکمیل‌شده",
    className: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  },
  CANCELLED: {
    label: "لغوشده",
    className: "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300",
  },
  ARCHIVED: {
    label: "بایگانی‌شده",
    className: "bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-400",
  },
};

export const ENTITY_TYPE_LABELS: Record<EntityType, string> = {
  ADMIN_USER: "مدیر",
  EMPLOYEE: "نیرو",
  TEAM: "تیم",
  PROJECT: "پروژه",
  TASK: "تسک",
  SCHEDULE_EVENT: "برنامه اجرایی",
  EQUIPMENT: "تجهیز",
  INVOICE: "فاکتور",
};

// Ordered Saturday (6) -> Friday (5) matching JS Date.getDay()
export const PERSIAN_WEEKDAYS = [
  { day: 6, short: "ش", label: "شنبه" },
  { day: 0, short: "ی", label: "یکشنبه" },
  { day: 1, short: "د", label: "دوشنبه" },
  { day: 2, short: "س", label: "سه‌شنبه" },
  { day: 3, short: "چ", label: "چهارشنبه" },
  { day: 4, short: "پ", label: "پنج‌شنبه" },
  { day: 5, short: "ج", label: "جمعه" },
] as const;

export function minutesToTimeString(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function timeStringToMinutes(timeStr: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(timeStr.trim());
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}
