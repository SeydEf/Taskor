import Link from "next/link";
import type { EntityType } from "@prisma/client";
import { Search } from "lucide-react";
import { formatJalaliAscii } from "@/lib/jalali";
import { ENTITY_TYPE_LABELS } from "@/lib/labels";
import { listGlobalActivities } from "@/modules/activity/queries";
import { JalaliDatePicker } from "@/components/jalali/JalaliDatePicker";
import { ActivityFeed } from "@/components/shared/ActivityFeed";
import { Pagination } from "@/components/shared/Pagination";
import { Button, Card, Input, Select } from "@/components/ui/primitives";

export const dynamic = "force-dynamic";

const ENTITY_TYPES = Object.keys(ENTITY_TYPE_LABELS) as EntityType[];

export default async function ActivityPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    entityType?: string;
    action?: string;
    dateFrom?: string;
    dateTo?: string;
    page?: string;
  }>;
}) {
  const params = await searchParams;
  const entityType =
    params.entityType &&
    ENTITY_TYPES.includes(params.entityType as EntityType)
      ? (params.entityType as EntityType)
      : "ALL";
  const page = Math.max(1, Number(params.page) || 1);

  const result = await listGlobalActivities({
    search: params.q?.trim() ?? "",
    entityType,
    action: params.action?.trim() ?? "",
    dateFrom: params.dateFrom ?? "",
    dateTo: params.dateTo ?? "",
    page,
    pageSize: 25,
  });

  function buildPageHref(nextPage: number) {
    const sp = new URLSearchParams();
    if (params.q) sp.set("q", params.q);
    if (entityType !== "ALL") sp.set("entityType", entityType);
    if (params.action) sp.set("action", params.action);
    if (params.dateFrom) sp.set("dateFrom", params.dateFrom);
    if (params.dateTo) sp.set("dateTo", params.dateTo);
    sp.set("page", String(nextPage));
    return `/activity?${sp.toString()}`;
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">
          تاریخچه یکپارچه عملیات
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          ثبت دائمی تمام رویدادهای پروژه‌ها، تسک‌ها، برنامه‌ها، تجهیزات، فاکتورها و احراز هویت ({formatJalaliAscii(new Date())})
        </p>
      </div>

      <Card className="p-3">
        <form
          method="GET"
          action="/activity"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2"
        >
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute start-3 top-3 h-4 w-4 text-slate-400" />
            <Input
              name="q"
              defaultValue={params.q ?? ""}
              placeholder="جست‌وجو در شرح رویداد..."
              className="ps-9"
            />
          </div>
          <Select name="entityType" defaultValue={entityType}>
            <option value="ALL">همه بخش‌ها</option>
            {ENTITY_TYPES.map((t) => (
              <option key={t} value={t}>
                {ENTITY_TYPE_LABELS[t]}
              </option>
            ))}
          </Select>
          <Select name="action" defaultValue={params.action ?? ""}>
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
            defaultValue={params.dateFrom ?? ""}
            placeholder="از تاریخ"
          />
          <div className="flex gap-2">
            <JalaliDatePicker
              name="dateTo"
              defaultValue={params.dateTo ?? ""}
              placeholder="تا تاریخ"
              className="flex-1"
            />
            <Button type="submit" variant="secondary">
              فیلتر
            </Button>
          </div>
        </form>
        <div className="mt-2 flex justify-end">
          <Link
            href="/activity"
            className="text-xs text-slate-500 hover:text-slate-700"
          >
            پاک‌کردن فیلترها
          </Link>
        </div>
      </Card>

      <ActivityFeed
        items={result.items}
        emptyMessage="رویدادی مطابق با فیلترهای انتخاب‌شده یافت نشد."
      />

      <Pagination
        page={result.page}
        pageSize={result.pageSize}
        total={result.total}
        buildHref={buildPageHref}
      />
    </div>
  );
}
