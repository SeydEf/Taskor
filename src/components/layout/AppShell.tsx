"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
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
  Menu,
  Plus,
  ReceiptText,
  Settings,
  Users,
  Wrench,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { logoutAction } from "@/modules/auth/actions";
import { Badge, Button } from "@/components/ui/primitives";
import { ThemeToggle } from "./ThemeToggle";
import { NAV_ITEMS, type NavItem } from "./nav-items";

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
          <div>
            <p className="text-base font-bold text-slate-900 dark:text-white">
              تسکور
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              مدیریت عملیات فنی
            </p>
          </div>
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
            <span className="lg:hidden font-bold text-slate-900 dark:text-white">
              تسکور
            </span>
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

        <main className="flex-1 p-4 pb-24 lg:p-6 lg:pb-8 max-w-[1600px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="no-print lg:hidden fixed bottom-0 inset-x-0 z-40 grid grid-cols-5 h-16 border-t border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
        <Link
          href="/"
          className={cn(
            "flex flex-col items-center justify-center gap-1 text-[11px]",
            isActive("/")
              ? "text-blue-600 dark:text-blue-400 font-medium"
              : "text-slate-500 dark:text-slate-400"
          )}
        >
          <LayoutDashboard className="h-5 w-5" />
          <span>داشبورد</span>
        </Link>

        <span className="flex flex-col items-center justify-center gap-1 text-[11px] text-slate-400 dark:text-slate-600">
          <CalendarCheck2 className="h-5 w-5" />
          <span>امروز</span>
        </span>

        <button
          type="button"
          onClick={() => setQuickAddOpen(true)}
          aria-label="ثبت سریع"
          className="flex items-center justify-center"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-sm">
            <Plus className="h-5 w-5" />
          </span>
        </button>

        <Link
          href="/settings"
          className={cn(
            "flex flex-col items-center justify-center gap-1 text-[11px]",
            isActive("/settings")
              ? "text-blue-600 dark:text-blue-400 font-medium"
              : "text-slate-500 dark:text-slate-400"
          )}
        >
          <Settings className="h-5 w-5" />
          <span>تنظیمات</span>
        </Link>

        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className="flex flex-col items-center justify-center gap-1 text-[11px] text-slate-600 dark:text-slate-300"
        >
          <Menu className="h-5 w-5" />
          <span>منو</span>
        </button>
      </nav>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative ms-auto flex h-full w-72 max-w-[85vw] flex-col bg-white dark:bg-slate-900 border-s border-slate-200 dark:border-slate-800 p-4">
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

      {/* Quick Add Dialog (Phase 1 Shell) */}
      {quickAddOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setQuickAddOpen(false)}
          />
          <div className="relative w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                ثبت سریع (+)
              </h2>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setQuickAddOpen(false)}
                aria-label="بستن"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-6 mb-4">
              فرم‌های ثبت سریع پروژه، فرد، تسک کانبان، برنامه روزانه، تجهیز و فاکتور به‌ترتیب در فازهای ۲ تا ۵ به این پنجره متصل می‌شوند.
            </p>
            <div className="flex items-center justify-end gap-2">
              <Link
                href="/settings"
                onClick={() => setQuickAddOpen(false)}
                className="inline-flex h-10 items-center rounded-xl bg-slate-100 px-4 text-sm font-medium text-slate-900 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-100"
              >
                تنظیمات و امنیت
              </Link>
              <Button type="button" onClick={() => setQuickAddOpen(false)}>
                متوجه شدم
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
