import type { EntityType } from "@prisma/client";
import { formatJalaliDateTime } from "@/lib/jalali";
import {
  EQUIPMENT_STATUS_LABELS,
  INVOICE_STATUS_LABELS,
  PERSIAN_WEEKDAYS,
  PRIORITY_LABELS,
  PROJECT_STATUS_LABELS,
  SCHEDULE_STATUS_LABELS,
  TASK_COLOR_PRESETS,
  minutesToTimeString,
} from "@/lib/labels";
import { formatToman, toPersianDigits } from "@/lib/persian";

export interface DiffLookupOption {
  id: string;
  label: string;
}

export interface ActivityDiffLookups {
  projects?: DiffLookupOption[];
  employees?: DiffLookupOption[];
  teams?: DiffLookupOption[];
  tasks?: DiffLookupOption[];
  statuses?: Array<{ id: string; name: string }>;
}

export interface ChangedField {
  key: string;
  label: string;
  oldValueLabel: string;
  newValueLabel: string;
}

const IGNORED_KEYS = new Set([
  "id",
  "cascadedTasks",
  "cascadedEvents",
  "conflictCount",
]);

const FIELD_LABELS: Partial<Record<EntityType, Record<string, string>>> = {
  PROJECT: {
    code: "کد پروژه",
    name: "نام پروژه",
    clientName: "کارفرما / مشتری",
    projectType: "نوع پروژه",
    address: "آدرس محل اجرا",
    description: "توضیحات",
    startDateJalali: "تاریخ شروع",
    expectedEndDateJalali: "پایان پیش‌بینی‌شده",
    actualEndDateJalali: "پایان واقعی",
    status: "وضعیت",
    priority: "اولویت",
  },
  TASK: {
    title: "عنوان تسک",
    description: "توضیحات",
    projectId: "پروژه",
    teamId: "تیم اجرایی",
    statusId: "ستون وضعیت",
    status: "وضعیت",
    priority: "اولویت",
    color: "رنگ برچسب",
    location: "محل اجرا",
    startDateJalali: "تاریخ شروع",
    deadlineJalali: "مهلت انجام",
    deadline: "مهلت انجام",
    assigneeIds: "مسئولان",
    sortOrder: "ترتیب در ستون",
  },
  SCHEDULE_EVENT: {
    title: "عنوان برنامه",
    description: "توضیحات",
    projectId: "پروژه مرتبط",
    teamId: "تیم اجرایی",
    location: "محل اجرا",
    eventDateJalali: "تاریخ اجرا",
    hasTime: "ساعت مشخص",
    startTime: "ساعت شروع",
    endTime: "ساعت پایان",
    startAt: "زمان شروع",
    endAt: "زمان پایان",
    status: "وضعیت",
    priority: "اولویت",
    color: "رنگ برچسب",
    assigneeIds: "اعضای تیم / نفرات",
    overrideConflictNote: "توضیح عبور از تداخل",
    sortOrder: "ترتیب در ستون",
  },
  EQUIPMENT: {
    trackingCode: "کد رهگیری",
    name: "نام تجهیز",
    category: "دسته‌بندی",
    brand: "برند",
    model: "مدل",
    serialNumber: "شماره سریال",
    quantity: "تعداد",
    appearanceCondition: "وضعیت ظاهری",
    deliveredBy: "تحویل‌دهنده",
    receivedBy: "دریافت‌کننده",
    receivedAtJalali: "تاریخ ورود",
    storageLocation: "محل نگهداری",
    faultDescription: "شرح خرابی / توضیحات",
    status: "وضعیت فعلی",
    projectId: "پروژه مرتبط",
    taskId: "تسک مرتبط",
    handoverPerson: "تحویل‌گیرنده / شخص",
  },
  INVOICE: {
    invoiceNumber: "شماره فاکتور",
    vendor: "فروشنده / تأمین‌کننده",
    deliveredBy: "تحویل‌دهنده",
    issuedAtJalali: "تاریخ صدور",
    receivedAtJalali: "تاریخ دریافت",
    amount: "مبلغ",
    currency: "واحد پول",
    category: "دسته‌بندی خرید",
    description: "شرح خرید",
    managerNotes: "توضیحات مدیر پروژه",
    handedToCommerceAtJalali: "تاریخ تحویل به بازرگانی",
    commerceReceiver: "تحویل‌گیرنده بازرگانی",
    handedToAccountingAtJalali: "تاریخ تحویل به حسابداری",
    accountingReceiver: "تحویل‌گیرنده حسابداری",
    status: "وضعیت",
    projectId: "پروژه مرتبط",
    receiverName: "تحویل‌گیرنده",
    notes: "یادداشت",
  },
  EMPLOYEE: {
    firstName: "نام",
    lastName: "نام خانوادگی",
    phone: "تلفن",
    jobTitle: "سمت شغلی",
    notes: "توضیحات",
    isActive: "وضعیت فعالیت",
    workingDays: "روزهای کاری",
    workStartMin: "ساعت شروع کار",
    workEndMin: "ساعت پایان کار",
  },
  TEAM: {
    name: "نام تیم",
    description: "توضیحات",
    leadId: "سرپرست تیم",
    memberIds: "اعضای تیم",
    memberCount: "تعداد اعضا",
  },
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function normalizeForCompare(value: unknown): string {
  if (value === null || value === undefined || value === "") return "";
  if (Array.isArray(value)) {
    return JSON.stringify([...value].map(String).sort());
  }
  return JSON.stringify(value);
}

function lookupLabel(
  list: DiffLookupOption[] | undefined,
  id: string
): string | undefined {
  return list?.find((item) => item.id === id)?.label;
}

function formatFieldValue(
  entityType: EntityType,
  key: string,
  value: unknown,
  lookups?: ActivityDiffLookups
): string {
  if (value === null || value === undefined || value === "") return "—";

  if (key === "priority" && typeof value === "string") {
    return PRIORITY_LABELS[value as keyof typeof PRIORITY_LABELS]?.label ?? value;
  }
  if (key === "status" && typeof value === "string") {
    if (entityType === "PROJECT") {
      return PROJECT_STATUS_LABELS[value as keyof typeof PROJECT_STATUS_LABELS]?.label ?? value;
    }
    if (entityType === "SCHEDULE_EVENT") {
      return SCHEDULE_STATUS_LABELS[value as keyof typeof SCHEDULE_STATUS_LABELS]?.label ?? value;
    }
    if (entityType === "EQUIPMENT") {
      return EQUIPMENT_STATUS_LABELS[value as keyof typeof EQUIPMENT_STATUS_LABELS]?.label ?? value;
    }
    if (entityType === "INVOICE") {
      return INVOICE_STATUS_LABELS[value as keyof typeof INVOICE_STATUS_LABELS]?.label ?? value;
    }
    return value;
  }
  if (key === "statusId" && typeof value === "string") {
    return lookups?.statuses?.find((s) => s.id === value)?.name ?? value;
  }
  if (key === "projectId" && typeof value === "string") {
    return lookupLabel(lookups?.projects, value) ?? value;
  }
  if (key === "teamId" && typeof value === "string") {
    return lookupLabel(lookups?.teams, value) ?? value;
  }
  if (key === "taskId" && typeof value === "string") {
    return lookupLabel(lookups?.tasks, value) ?? value;
  }
  if (key === "leadId" && typeof value === "string") {
    return lookupLabel(lookups?.employees, value) ?? value;
  }
  if ((key === "assigneeIds" || key === "memberIds") && Array.isArray(value)) {
    if (value.length === 0) return "بدون عضو";
    return value
      .map((id) => lookupLabel(lookups?.employees, String(id)) ?? String(id))
      .join("، ");
  }
  if (key === "workingDays" && Array.isArray(value)) {
    return value
      .map(
        (d) =>
          PERSIAN_WEEKDAYS.find((w) => w.day === Number(d))?.label ?? String(d)
      )
      .join("، ");
  }
  if (key === "color" && typeof value === "string") {
    return TASK_COLOR_PRESETS.find((c) => c.value === value)?.label ?? value;
  }
  if (key === "amount") {
    try {
      return formatToman(BigInt(String(value)));
    } catch {
      return String(value);
    }
  }
  if ((key === "workStartMin" || key === "workEndMin") && typeof value === "number") {
    return toPersianDigits(minutesToTimeString(value));
  }
  if (typeof value === "boolean") {
    if (key === "isActive") return value ? "فعال" : "غیرفعال";
    return value ? "بله" : "خیر";
  }
  if (
    (key === "deadline" || key === "startAt" || key === "endAt") &&
    typeof value === "string"
  ) {
    const dt = new Date(value);
    if (!Number.isNaN(dt.getTime())) {
      return formatJalaliDateTime(dt);
    }
  }
  if (typeof value === "number") {
    return toPersianDigits(value);
  }
  return toPersianDigits(String(value));
}

export function getChangedFields(
  entityType: EntityType,
  oldData: unknown,
  newData: unknown,
  lookups?: ActivityDiffLookups
): ChangedField[] {
  if (!isRecord(oldData) || !isRecord(newData)) return [];

  const labels = FIELD_LABELS[entityType] ?? {};
  const keys = new Set([...Object.keys(oldData), ...Object.keys(newData)]);
  const changes: ChangedField[] = [];

  for (const key of keys) {
    if (IGNORED_KEYS.has(key)) continue;
    // Only compare keys that existed in the same snapshot format or appear in both sides
    if (!(key in oldData) && !(key in newData)) continue;

    const prev = oldData[key];
    const next = newData[key];
    if (normalizeForCompare(prev) === normalizeForCompare(next)) continue;

    changes.push({
      key,
      label: labels[key] ?? key,
      oldValueLabel: formatFieldValue(entityType, key, prev, lookups),
      newValueLabel: formatFieldValue(entityType, key, next, lookups),
    });
  }

  return changes;
}
