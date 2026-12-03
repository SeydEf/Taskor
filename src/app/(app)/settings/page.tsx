import Link from "next/link";
import { db } from "@/lib/db";
import { formatJalaliDateTime } from "@/lib/jalali";
import { toPersianDigits } from "@/lib/persian";
import { requireAdmin } from "@/modules/auth/session";
import { listTrashItems } from "@/modules/trash/service";
import { Badge, Card } from "@/components/ui/primitives";
import { ChangePasswordForm } from "./ChangePasswordForm";
import { TrashWorkspace } from "./TrashWorkspace";

export const dynamic = "force-dynamic";

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const session = await requireAdmin();
  const params = await searchParams;
  const activeTab = params.tab === "trash" ? "trash" : "general";

  const [statuses, trashItems] = await Promise.all([
    db.taskStatus.findMany({ orderBy: { sortOrder: "asc" } }),
    listTrashItems(),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">
          تنظیمات، امنیت و سطل زباله
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          مدیریت حساب مدیر، وضعیت‌های پایه کانبان و بازیابی یا پاک‌سازی موارد حذف‌شده
        </p>
      </div>

      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
        <Link
          href="/settings"
          className={`rounded-xl px-4 py-2 text-sm font-medium transition-colors ${
            activeTab === "general"
              ? "bg-blue-600 text-white"
              : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          }`}
        >
          امنیت و کانبان
        </Link>
        <Link
          href="/settings?tab=trash"
          className={`rounded-xl px-4 py-2 text-sm font-medium transition-colors ${
            activeTab === "trash"
              ? "bg-blue-600 text-white"
              : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          }`}
        >
          سطل زباله ({toPersianDigits(trashItems.length)})
        </Link>
      </div>

      {activeTab === "trash" ? (
        <TrashWorkspace
          items={trashItems.map((t) => ({
            ...t,
            archivedAtLabel: formatJalaliDateTime(t.archivedAt),
          }))}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card className="p-5 space-y-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                تغییر رمز عبور مدیر
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                حساب فعال: {session.fullName} (@{session.username})
              </p>
            </div>
            <ChangePasswordForm />
          </Card>

          <Card className="p-5 space-y-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                ستون‌های استاندارد کانبان
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                نام و رنگ هر ستون را می‌توانید مستقیم از صفحه برد کانبان ویرایش کنید.
              </p>
            </div>

            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {statuses.map((st) => (
                <li
                  key={st.id}
                  className="py-2.5 flex items-center justify-between text-sm"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-3 w-3 rounded-full shrink-0"
                      style={{ backgroundColor: st.color }}
                    />
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {st.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {st.isCompleted && (
                      <Badge className="bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                        نهایی
                      </Badge>
                    )}
                    <span className="text-xs text-slate-400">
                      ترتیب: {toPersianDigits(st.sortOrder)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      )}
    </div>
  );
}
