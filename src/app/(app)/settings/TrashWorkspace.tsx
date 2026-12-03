"use client";

import { useState } from "react";
import { RotateCcw, Trash2 } from "lucide-react";
import { ENTITY_TYPE_LABELS } from "@/lib/labels";
import { toPersianDigits } from "@/lib/persian";
import {
  purgeTrashItemAction,
  restoreTrashItemAction,
} from "@/modules/trash/actions";
import type { TrashEntityType } from "@/modules/trash/service";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { EmptyState } from "@/components/shared/EmptyState";

export interface SerializedTrashItem {
  id: string;
  entityType: TrashEntityType;
  title: string;
  subtitle: string;
  archivedAtLabel: string;
  canPurge: boolean;
  purgeBlockReason: string | null;
}

export function TrashWorkspace({ items }: { items: SerializedTrashItem[] }) {
  const [error, setError] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  async function handleRestore(entityType: TrashEntityType, id: string) {
    setError(null);
    setBusyKey(`${entityType}:${id}`);
    try {
      const res = await restoreTrashItemAction(entityType, id);
      if (!res.ok) setError(res.error);
    } finally {
      setBusyKey(null);
    }
  }

  async function handlePurge(entityType: TrashEntityType, id: string) {
    setError(null);
    const res = await purgeTrashItemAction(entityType, id);
    if (!res.ok) setError(res.error);
  }

  if (items.length === 0) {
    return (
      <EmptyState
        title="سطل زباله خالی است"
        description="موارد حذف‌شده (پروژه، نیرو، تیم، تسک و برنامه اجرایی) ابتدا به اینجا منتقل می‌شوند و در صورت نیاز قابل بازیابی یا حذف کامل هستند."
      />
    );
  }

  return (
    <div className="space-y-3">
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/50 dark:text-rose-300">
          {error}
        </div>
      )}

      <Card className="divide-y divide-slate-100 dark:divide-slate-800">
        {items.map((item) => {
          const key = `${item.entityType}:${item.id}`;
          return (
            <div
              key={key}
              className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge className="text-[11px]">
                    {ENTITY_TYPE_LABELS[item.entityType]}
                  </Badge>
                  <span className="font-bold text-sm text-slate-900 dark:text-white">
                    {item.title}
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {item.subtitle} • زمان حذف: {item.archivedAtLabel}
                </p>
                {!item.canPurge && item.purgeBlockReason && (
                  <p className="text-[11px] text-amber-600 dark:text-amber-400">
                    حذف کامل غیرفعال است ({item.purgeBlockReason})
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={busyKey === key}
                  onClick={() => handleRestore(item.entityType, item.id)}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>بازیابی</span>
                </Button>

                {item.canPurge ? (
                  <ConfirmDialog
                    triggerLabel="حذف کامل"
                    triggerIcon={<Trash2 className="h-3.5 w-3.5" />}
                    triggerVariant="danger"
                    title="حذف کامل و دائمی"
                    description={`آیا از حذف دائمی «${item.title}» مطمئن هستید؟ این رکورد به‌طور کامل از دیتابیس پاک می‌شود و قابل بازگشت نیست.`}
                    confirmLabel="حذف دائمی"
                    onConfirm={() => handlePurge(item.entityType, item.id)}
                  />
                ) : (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled
                    title={
                      item.purgeBlockReason ?? "دارای سوابق وابسته است"
                    }
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>حذف کامل</span>
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </Card>

      <p className="text-xs text-slate-400">
        مجموع موارد در سطل زباله: {toPersianDigits(items.length)} مورد
      </p>
    </div>
  );
}
