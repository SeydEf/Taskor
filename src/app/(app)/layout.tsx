import type { ReactNode } from "react";
import { formatJalaliWeekday } from "@/lib/jalali";
import { requireAdmin } from "@/modules/auth/session";
import { AppShell } from "@/components/layout/AppShell";

export default async function AppLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await requireAdmin();
  const todayLabel = formatJalaliWeekday(new Date());

  return (
    <AppShell
      userFullName={session.fullName}
      username={session.username}
      todayLabel={todayLabel}
    >
      {children}
    </AppShell>
  );
}
