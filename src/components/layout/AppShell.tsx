"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useState, type ReactNode } from "react";
import {
  BarChart3,
  CalendarCheck2,
  CalendarDays,
  FolderKanban,
  Gauge,
  History,
  KanbanSquare,
  LayoutDashboard,
  LogOut,
  Plus,
  ReceiptText,
  Settings,
  Users,
  Wrench,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { logoutAction } from "@/modules/auth/actions";
import { NavigationHistoryTracker } from "@/components/shared/SmartBackButton";
import { Badge, Button } from "@/components/ui/primitives";
import { ThemeToggle } from "./ThemeToggle";
import { MobileFloatingNav } from "./MobileFloatingNav";
import { NAV_ITEMS, type NavItem } from "./nav-items";
import { GlobalLookupsProvider } from "./GlobalLookupsContext";
import { QuickAddModal, type GlobalLookupOptions } from "./QuickAddModal";

const ICON_MAP = {
  LayoutDashboard,
  CalendarCheck2,
  CalendarDays,
  Gauge,
  KanbanSquare,
  FolderKanban,
  Users,
  Wrench,
  ReceiptText,
  History,
  BarChart3,
  Settings,
} as const;

interface AppShellProps {
  children: ReactNode;
  userFullName: string;
  username: string;
  todayLabel: string;
  lookups: GlobalLookupOptions;
}

function NavLinkItem({
  item,
  active,
  onNavigate,
}: {
  item: NavItem;
  active: boolean;
  onNavigate?: () => void;
}) {
  const Icon = ICON_MAP[item.iconName];

  if (!item.enabled) {
    return (
      <div
        aria-disabled="true"
        className="flex items-center justify-between rounded-xl px-3 py-2.5 text-sm text-slate-400 dark:text-slate-600 select-none"
      >
        <span className="flex items-center gap-3">
          <Icon className="h-4 w-4 shrink-0" />
          <span>{item.label}</span>
        </span>
        {item.phaseLabel && (
          <Badge className="bg-slate-100 text-slate-400 dark:bg-slate-800/70 dark:text-slate-500 text-[10px]">
            {item.phaseLabel}
          </Badge>
        )}
      </div>
    );
  }

  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      className={cn(
        "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
        active
          ? "bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-400"
          : "text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800/70"
      )}
    >
      <Icon className="h-4 w-4 shrink-0" />
      <span>{item.label}</span>
    </Link>
  );
}

export function AppShell({
  children,
  userFullName,
  username,
  todayLabel,
  lookups,
}: AppShellProps) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 lg:start-0 border-e border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex h-16 items-center justify-between px-4 border-b border-slate-200 dark:border-slate-800">
          <Link href="/" className="flex items-center gap-2.5 min-w-0">
            <img
              src="/icon-192.png"
              alt="تسکور"
              width={36}
              height={36}
              className="h-9 w-9 shrink-0 rounded-xl shadow-xs"
            />
            <div className="min-w-0">
              <p className="text-base font-bold text-slate-900 dark:text-white leading-tight">
                تسکور
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                مدیریت عملیات فنی
              </p>
            </div>
          </Link>
          <ThemeToggle />
        </div>

        <div className="p-3">
          <Button
            type="button"
            className="w-full justify-center"
            onClick={() => setQuickAddOpen(true)}
          >
            <Plus className="h-4 w-4" />
            <span>ثبت سریع</span>
          </Button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 space-y-1">
          {NAV_ITEMS.map((item) => (
            <NavLinkItem
              key={item.href}
              item={item}
              active={isActive(item.href)}
            />
          ))}
        </nav>

        <div className="p-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
              {userFullName}
            </p>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
              @{username}
            </p>
          </div>
          <form action={logoutAction}>
            <Button
              type="submit"
              variant="ghost"
              size="icon"
              title="خروج از حساب"
              aria-label="خروج از حساب"
            >
              <LogOut className="h-4 w-4 text-rose-500" />
            </Button>
          </form>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col lg:ps-64 min-w-0">
        {/* Mobile & Tablet Top Bar */}
        <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90 lg:px-6">
          <div className="flex items-center gap-2 min-w-0">
            <Link
              href="/"
              className="lg:hidden inline-flex items-center gap-2 shrink-0"
            >
              <img
                src="/icon-192.png"
                alt="تسکور"
                width={28}
                height={28}
                className="h-7 w-7 rounded-lg shadow-xs"
              />
              <span className="font-bold text-slate-900 dark:text-white">
                تسکور
              </span>
            </Link>
            <span className="hidden sm:inline text-sm text-slate-600 dark:text-slate-300 truncate">
              {todayLabel}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="sm:hidden text-xs text-slate-500 dark:text-slate-400">
              {todayLabel}
            </span>
            <div className="lg:hidden">
              <ThemeToggle />
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 pb-28 lg:p-6 lg:pb-8 max-w-[1600px] w-full mx-auto">
          <GlobalLookupsProvider value={lookups}>
            {children}
          </GlobalLookupsProvider>
        </main>
      </div>

      {/* Mobile Floating Liquid Glass Navigation */}
      <MobileFloatingNav
        pathname={pathname}
        mobileMenuOpen={mobileMenuOpen}
        onOpenQuickAdd={() => setQuickAddOpen(true)}
        onOpenMenu={() => setMobileMenuOpen(true)}
      />

      {/* Mobile Drawer (opens from the right in RTL) */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex justify-start">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="drawer-enter-right relative flex h-full w-72 max-w-[85vw] flex-col bg-white dark:bg-slate-900 border-e border-slate-200 dark:border-slate-800 p-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div>
                <p className="font-bold text-slate-900 dark:text-white">
                  {userFullName}
                </p>
                <p className="text-xs text-slate-500">@{username}</p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="بستن منو"
              >
                <X className="h-5 w-5" />
              </Button>
            </div>

            <nav className="flex-1 overflow-y-auto py-3 space-y-1">
              {NAV_ITEMS.map((item) => (
                <NavLinkItem
                  key={item.href}
                  item={item}
                  active={isActive(item.href)}
                  onNavigate={() => setMobileMenuOpen(false)}
                />
              ))}
            </nav>

            <form action={logoutAction} className="pt-3 border-t border-slate-200 dark:border-slate-800">
              <Button
                type="submit"
                variant="outline"
                className="w-full text-rose-600 dark:text-rose-400"
              >
                <LogOut className="h-4 w-4" />
                <span>خروج از حساب</span>
              </Button>
            </form>
          </div>
        </div>
      )}

      <QuickAddModal
        open={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
        lookups={lookups}
      />

      <Suspense fallback={null}>
        <NavigationHistoryTracker />
      </Suspense>
    </div>
  );
}
