import type { EntityType } from "@prisma/client";
import { formatJalaliAscii } from "@/lib/jalali";
import { ENTITY_TYPE_LABELS } from "@/lib/labels";
import { listGlobalActivities } from "@/modules/activity/queries";
import { ActivityFeed } from "@/components/shared/ActivityFeed";
import { Pagination } from "@/components/shared/Pagination";
import { ActivityFilters } from "./ActivityFilters";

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

      <ActivityFilters
        initialFilters={{
          q: params.q ?? "",
          entityType,
          action: params.action ?? "",
          dateFrom: params.dateFrom ?? "",
          dateTo: params.dateTo ?? "",
        }}
      />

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
