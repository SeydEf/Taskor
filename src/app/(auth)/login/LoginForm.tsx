"use client";

import { useActionState } from "react";
import { Lock, User } from "lucide-react";
import { loginAction, type ActionState } from "@/modules/auth/actions";
import { Button, Card, Input } from "@/components/ui/primitives";

const INITIAL_STATE: ActionState = {};

export function LoginForm({ nextPath }: { nextPath?: string }) {
  const [state, formAction, pending] = useActionState(
    loginAction,
    INITIAL_STATE
  );

  return (
    <Card className="w-full max-w-sm p-6">
      <div className="mb-6 text-center">
        <img
          src="/icon-192.png"
          alt="تسکور"
          width={56}
          height={56}
          className="mx-auto mb-3 h-14 w-14 rounded-2xl shadow-sm"
        />
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">
          ورود به سامانه تسکور
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          پنل مدیریت عملیات، پروژه‌ها و تجهیزات
        </p>
      </div>

      <form action={formAction} className="space-y-4">
        {nextPath && <input type="hidden" name="next" value={nextPath} />}

        <div className="space-y-1.5">
          <label
            htmlFor="username"
            className="block text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            نام کاربری
          </label>
          <div className="relative">
            <User className="pointer-events-none absolute start-3 top-3 h-4 w-4 text-slate-400" />
            <Input
              id="username"
              name="username"
              type="text"
              autoComplete="username"
              required
              dir="ltr"
              className="ps-9 text-left"
              placeholder="admin"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="password"
            className="block text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            رمز عبور
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute start-3 top-3 h-4 w-4 text-slate-400" />
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              dir="ltr"
              className="ps-9 text-left"
              placeholder="••••••••"
            />
          </div>
        </div>

        {state.error && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/50 dark:text-rose-300"
          >
            {state.error}
          </div>
        )}

        <Button type="submit" className="w-full" size="lg" disabled={pending}>
          {pending ? "در حال بررسی..." : "ورود به سامانه"}
        </Button>
      </form>
    </Card>
  );
}
