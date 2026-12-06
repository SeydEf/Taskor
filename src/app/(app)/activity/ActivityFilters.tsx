"use client";

import type { EntityType } from "@prisma/client";
import { Search } from "lucide-react";
import { ENTITY_TYPE_LABELS } from "@/lib/labels";
import { useLiveFilters } from "@/lib/use-live-filters";
import { JalaliDatePicker } from "@/components/jalali/JalaliDatePicker";
import { Card, Input, Select } from "@/components/ui/primitives";

const ENTITY_TYPES: EntityType[] = [
  "PROJECT",
  "TASK",
  "SCHEDULE_EVENT",
  "EQUIPMENT",
  "INVOICE",
  "EMPLOYEE",
  "TEAM",
  "ADMIN_USER",
];

interface ActivityFiltersProps {
  initialFilters: {
    q: string;
    entityType: string;
    action: string;
    dateFrom: string;
    dateTo: string;
  };
}

export function ActivityFilters({ initialFilters }: ActivityFiltersProps) {
  const {
    values,
    setImmediate,
    setDebounced,
    applyNow,
    clearFilters,
    hasActiveFilters,
  } = useLiveFilters({
    basePath: "/activity",
    initialFilters,
    defaults: { entityType: "ALL" },
  });

  return (
    <Card className="p-3">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          applyNow();
        }}
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2"
      >
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none absolute start-3 top-3 h-4 w-4 text-slate-400" />
          <Input
            name="q"
            value={values.q}
            onChange={(e) => setDebounced("q", e.target.value)}
            placeholder="جست‌وجو در شرح رویداد..."
            className="ps-9"
          />
        </div>
        <Select
          name="entityType"
          value={values.entityType}
          onChange={(e) => setImmediate("entityType", e.target.value)}
        >
          <option value="ALL">همه بخش‌ها</option>
          {ENTITY_TYPES.map((t) => (
            <option key={t} value={t}>
              {ENTITY_TYPE_LABELS[t]}
            </option>
          ))}
        </Select>
        <Select
          name="action"
          value={values.action}
          onChange={(e) => setImmediate("action", e.target.value)}
        >
          <option value="">همه عملیات‌ها</option>
          <option value="CREATED">ایجاد</option>
          <option value="UPDATED">ویرایش</option>
          <option value="STATUS_CHANGED">تغییر وضعیت</option>
          <option value="KANBAN_MOVED">جابه‌جایی کانبان</option>
          <option value="MOVEMENT_RECORDED">گردش تجهیز</option>
          <option value="HANDOVER_OR_STATUS">تحویل فاکتور</option>
          <option value="DELETED">حذف</option>
          <option value="RESTORED">بازیابی</option>
        </Select>
        <JalaliDatePicker
          name="dateFrom"
          value={values.dateFrom}
          onChange={(v) => setImmediate("dateFrom", v)}
          placeholder="از تاریخ"
        />
        <JalaliDatePicker
          name="dateTo"
          value={values.dateTo}
          onChange={(v) => setImmediate("dateTo", v)}
          placeholder="تا تاریخ"
        />
      </form>
      {hasActiveFilters && (
        <div className="mt-2 flex justify-end">
          <button
            type="button"
            onClick={clearFilters}
            className="text-xs text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 cursor-pointer"
          >
            پاک‌کردن فیلترها
          </button>
        </div>
      )}
    </Card>
  );
}
