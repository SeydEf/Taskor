import Link from "next/link";
import type { EntityType } from "@prisma/client";
import { formatJalaliDateTime } from "@/lib/jalali";
import { ENTITY_TYPE_LABELS } from "@/lib/labels";
import { Badge, Card } from "@/components/ui/primitives";

export interface ActivityFeedItem {
  id: string;
  entityType: EntityType;
  entityId: string;
  action: string;
  description: string;
  createdAt: Date;
  actor: { fullName: string } | null;
}

export function getEntityHref(
  entityType: EntityType,
  entityId: string,
  action?: string
): string | null {
  if (action === "PURGED") return null;
  switch (entityType) {
    case "PROJECT":
      return `/projects/${entityId}`;
    case "TASK":
      return `/tasks/${entityId}`;
    case "EQUIPMENT":
      return `/equipment/${entityId}`;
    case "INVOICE":
      return `/invoices/${entityId}`;
    case "SCHEDULE_EVENT":
      return "/daily";
    case "EMPLOYEE":
    case "TEAM":
      return "/team";
    default:
      return null;
  }
}

export function ActivityFeed({
  items,
  emptyMessage = "هنوز رویدادی ثبت نشده است.",
}: {
  items: ActivityFeedItem[];
  emptyMessage?: string;
}) {
  return (
    <Card className="p-5">
      {items.length === 0 ? (
        <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
          {emptyMessage}
        </p>
      ) : (
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {items.map((item) => {
            const href = getEntityHref(item.entityType, item.entityId, item.action);
            return (
              <li
                key={item.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-slate-800 dark:text-slate-200">
                      {item.description}
                    </p>
                    {href && (
                      <Link
                        href={href}
                        className="text-xs text-blue-600 hover:underline dark:text-blue-400"
                      >
                        مشاهده
                      </Link>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <Badge className="text-[11px]">
                      {ENTITY_TYPE_LABELS[item.entityType]}
                    </Badge>
                    <span>{item.actor?.fullName ?? "سیستم"}</span>
                    <span>•</span>
                    <span dir="ltr">{item.action}</span>
                  </div>
                </div>
                <span className="shrink-0 text-xs text-slate-400">
                  {formatJalaliDateTime(item.createdAt)}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
