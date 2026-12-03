"use client";

import { useActionState } from "react";
import { changePasswordAction, type ActionState } from "@/modules/auth/actions";
import { Button, Input } from "@/components/ui/primitives";

const INITIAL_STATE: ActionState = {};

export function ChangePasswordForm() {
  const [state, formAction, pending] = useActionState(
    changePasswordAction,
    INITIAL_STATE
  );

  return (
    <form action={formAction} className="space-y-4 max-w-md">
      <div className="space-y-1.5">
        <label
          htmlFor="currentPassword"
          className="block text-sm font-medium text-slate-700 dark:text-slate-300"
        >
          رمز عبور فعلی
        </label>
        <Input
          id="currentPassword"
          name="currentPassword"
          type="password"
          required
          dir="ltr"
          className="text-left"
        />
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="newPassword"
          className="block text-sm font-medium text-slate-700 dark:text-slate-300"
        >
          رمز عبور جدید (حداقل ۸ کاراکتر)
        </label>
        <Input
          id="newPassword"
          name="newPassword"
          type="password"
          minLength={8}
          required
          dir="ltr"
          className="text-left"
        />
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="confirmPassword"
          className="block text-sm font-medium text-slate-700 dark:text-slate-300"
        >
          تکرار رمز عبور جدید
        </label>
        <Input
          id="confirmPassword"
          name="confirmPassword"
          type="password"
          minLength={8}
          required
          dir="ltr"
          className="text-left"
        />
      </div>

      {state.error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/50 dark:text-rose-300"
        >
          {state.error}
        </div>
      )}

      {state.success && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/50 dark:text-emerald-300"
        >
          {state.success}
        </div>
      )}

      <Button type="submit" disabled={pending}>
        {pending ? "در حال ذخیره..." : "تغییر رمز عبور"}
      </Button>
    </form>
  );
}
