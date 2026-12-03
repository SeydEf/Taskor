import type { EntityType, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { parseJalaliToUtc } from "@/lib/jalali";

export interface ListActivityParams {
  search?: string;
  entityType?: EntityType | "ALL";
  action?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  pageSize?: number;
}

export async function listGlobalActivities({
  search = "",
  entityType = "ALL",
  action = "",
  dateFrom = "",
  dateTo = "",
  page = 1,
  pageSize = 25,
}: ListActivityParams = {}) {
  const createdAtFilter: Prisma.DateTimeFilter = {};
  if (dateFrom) {
    const d = parseJalaliToUtc(dateFrom, "00:00");
    if (d) createdAtFilter.gte = d;
  }
  if (dateTo) {
    const d = parseJalaliToUtc(dateTo, "23:59");
    if (d) createdAtFilter.lte = d;
  }

  const where: Prisma.ActivityLogWhereInput = {
    ...(entityType !== "ALL" ? { entityType } : {}),
    ...(action ? { action: { contains: action, mode: "insensitive" } } : {}),
    ...(Object.keys(createdAtFilter).length > 0
      ? { createdAt: createdAtFilter }
      : {}),
    ...(search
      ? { description: { contains: search, mode: "insensitive" } }
      : {}),
  };

  const safePage = Math.max(1, page);
  const [items, total] = await Promise.all([
    db.activityLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (safePage - 1) * pageSize,
      take: pageSize,
      include: { actor: { select: { fullName: true } } },
    }),
    db.activityLog.count({ where }),
  ]);

  return { items, total, page: safePage, pageSize };
}
