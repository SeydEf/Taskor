import { db } from "@/lib/db";
import { normalizePersianInput, toPersianDigits } from "@/lib/persian";
import { logActivity } from "@/modules/activity/service";
import { hashPassword, verifyPassword } from "./password";
import type { SessionPayload } from "./session";

export const MAX_FAILED_LOGIN_ATTEMPTS = 5;
export const LOCKOUT_MINUTES = 15;

export interface LoginResult {
  ok: true;
  session: SessionPayload;
}

export interface LoginError {
  ok: false;
  error: string;
}

export async function authenticateAdmin(
  rawUsername: string,
  rawPassword: string,
  now = new Date()
): Promise<LoginResult | LoginError> {
  const username = normalizePersianInput(rawUsername).toLowerCase();
  if (!username || !rawPassword) {
    return { ok: false, error: "نام کاربری و رمز عبور الزامی است." };
  }

  const user = await db.adminUser.findUnique({ where: { username } });
  if (!user) {
    return { ok: false, error: "نام کاربری یا رمز عبور نادرست است." };
  }

  if (user.lockedUntil && user.lockedUntil > now) {
    const remainingMin = Math.max(
      1,
      Math.ceil((user.lockedUntil.getTime() - now.getTime()) / 60_000)
    );
    return {
      ok: false,
      error: `حساب به دلیل تلاش‌های ناموفق موقتاً قفل شده است. لطفاً ${toPersianDigits(remainingMin)} دقیقه دیگر تلاش کنید.`,
    };
  }

  const valid = verifyPassword(rawPassword, user.passwordHash);
  if (!valid) {
    const nextAttempts =
      user.lockedUntil && user.lockedUntil <= now
        ? 1
        : user.failedLoginAttempts + 1;
    const shouldLock = nextAttempts >= MAX_FAILED_LOGIN_ATTEMPTS;

    await db.adminUser.update({
      where: { id: user.id },
      data: {
        failedLoginAttempts: shouldLock ? 0 : nextAttempts,
        lockedUntil: shouldLock
          ? new Date(now.getTime() + LOCKOUT_MINUTES * 60_000)
          : null,
      },
    });

    if (shouldLock) {
      return {
        ok: false,
        error: `تعداد تلاش‌های ناموفق بیش از حد مجاز بود. حساب به مدت ${toPersianDigits(LOCKOUT_MINUTES)} دقیقه قفل شد.`,
      };
    }

    return { ok: false, error: "نام کاربری یا رمز عبور نادرست است." };
  }

  await db.$transaction(async (tx) => {
    await tx.adminUser.update({
      where: { id: user.id },
      data: { failedLoginAttempts: 0, lockedUntil: null },
    });
    await logActivity(tx, {
      actorId: user.id,
      entityType: "ADMIN_USER",
      entityId: user.id,
      action: "LOGIN",
      description: `ورود مدیر (${user.username}) به سامانه`,
    });
  });

  return {
    ok: true,
    session: {
      sub: user.id,
      username: user.username,
      fullName: user.fullName,
      role: user.role,
    },
  };
}

export async function changeAdminPassword(
  userId: string,
  currentPassword: string,
  newPassword: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const user = await db.adminUser.findUnique({ where: { id: userId } });
  if (!user) {
    return { ok: false, error: "حساب کاربری یافت نشد." };
  }

  if (!verifyPassword(currentPassword, user.passwordHash)) {
    return { ok: false, error: "رمز عبور فعلی نادرست است." };
  }

  if (newPassword.length < 8) {
    return { ok: false, error: "رمز عبور جدید باید حداقل ۸ کاراکتر باشد." };
  }

  await db.$transaction(async (tx) => {
    await tx.adminUser.update({
      where: { id: user.id },
      data: { passwordHash: hashPassword(newPassword) },
    });
    await logActivity(tx, {
      actorId: user.id,
      entityType: "ADMIN_USER",
      entityId: user.id,
      action: "PASSWORD_CHANGED",
      description: "تغییر رمز عبور حساب مدیر",
    });
  });

  return { ok: true };
}
