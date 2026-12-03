import { db } from "@/lib/db";
import { toPersianDigits } from "@/lib/persian";
import { requireAdmin } from "@/modules/auth/session";
import { Badge, Card } from "@/components/ui/primitives";
import { ChangePasswordForm } from "./ChangePasswordForm";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const session = await requireAdmin();
  const statuses = await db.taskStatus.findMany({
    orderBy: { sortOrder: "asc" },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">
          تنظیمات و امنیت
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          مدیریت حساب مدیر و وضعیت‌های پایه کانبان
        </p>
      </div>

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
              این ۶ وضعیت در دیتابیس Seed شده‌اند (ویرایش عنوان و رنگ در فاز ۳).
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
    </div>
  );
}
