"use client";

import Link from "next/link";
import {
  CalendarCheck2,
  KanbanSquare,
  LayoutDashboard,
  Menu,
  Plus,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface MobileFloatingNavProps {
  pathname: string;
  mobileMenuOpen: boolean;
  onOpenQuickAdd: () => void;
  onOpenMenu: () => void;
}

const TABS = [
  {
    key: "menu",
    href: null,
    label: "منو",
    Icon: Menu,
  },
  {
    key: "tasks",
    href: "/tasks",
    label: "کانبان",
    Icon: KanbanSquare,
  },
  {
    key: "daily",
    href: "/daily",
    label: "امروز",
    Icon: CalendarCheck2,
  },
  {
    key: "home",
    href: "/",
    label: "داشبورد",
    Icon: LayoutDashboard,
  },
] as const;

type TabKey = (typeof TABS)[number]["key"];

function getActiveTabKey(pathname: string, mobileMenuOpen: boolean): TabKey {
  if (mobileMenuOpen) return "menu";
  if (pathname === "/") return "home";
  if (pathname.startsWith("/daily")) return "daily";
  if (pathname.startsWith("/tasks")) return "tasks";
  return "menu";
}

export function MobileFloatingNav({
  pathname,
  mobileMenuOpen,
  onOpenQuickAdd,
  onOpenMenu,
}: MobileFloatingNavProps) {
  const activeKey = getActiveTabKey(pathname, mobileMenuOpen);
  const activeIndex = Math.max(
    0,
    TABS.findIndex((tab) => tab.key === activeKey)
  );

  return (
    <nav
      aria-label="ناوبری موبایل"
      className="no-print lg:hidden fixed bottom-0 inset-x-0 z-40 pointer-events-none px-3.5 pt-4 pb-[calc(0.65rem+env(safe-area-inset-bottom,0px))] bg-gradient-to-t from-slate-50/85 via-slate-50/35 to-transparent dark:from-slate-950/85 dark:via-slate-950/35"
    >
      <div className="mx-auto flex max-w-md items-center gap-2.5">
        {/* Main 4-Tab Floating Liquid Glass Pill */}
        <div className="liquid-glass-dock pointer-events-auto relative h-[62px] flex-1 rounded-full p-1.5">
          <div className="relative grid h-full w-full grid-cols-4 items-center">
            {/* Sliding Liquid Glass Active Indicator */}
            <div
              aria-hidden="true"
              className="liquid-glass-pill pointer-events-none absolute inset-y-0 right-0 w-1/4 rounded-full transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{ transform: `translateX(-${activeIndex * 100}%)` }}
            />

            {TABS.map((tab, idx) => {
              const active = activeIndex === idx;
              const Icon = tab.Icon;

              const inner = (
                <>
                  <Icon
                    className={cn(
                      "h-[19px] w-[19px] shrink-0 transition-colors duration-200",
                      active
                        ? "text-blue-600 dark:text-blue-300 stroke-[2.3]"
                        : "text-slate-600 dark:text-slate-300/85"
                    )}
                  />
                  <span
                    className={cn(
                      "mt-1 whitespace-nowrap text-[10.5px] leading-none transition-colors duration-200",
                      active
                        ? "font-bold text-blue-700 dark:text-blue-200"
                        : "font-medium text-slate-600 dark:text-slate-300/85"
                    )}
                  >
                    {tab.label}
                  </span>
                </>
              );

              const itemClass =
                "relative z-10 flex h-full flex-col items-center justify-center rounded-full transition-transform duration-100 active:scale-95";

              if (tab.href) {
                return (
                  <Link
                    key={tab.key}
                    href={tab.href}
                    aria-current={active ? "page" : undefined}
                    className={itemClass}
                  >
                    {inner}
                  </Link>
                );
              }

              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={onOpenMenu}
                  aria-label="منو"
                  aria-expanded={mobileMenuOpen}
                  className={itemClass}
                >
                  {inner}
                </button>
              );
            })}
          </div>
        </div>

        {/* Separate Circular Liquid Glass Quick-Add Bubble */}
        <button
          type="button"
          onClick={onOpenQuickAdd}
          aria-label="ثبت سریع"
          className="liquid-glass-fab pointer-events-auto flex h-[62px] w-[62px] shrink-0 items-center justify-center rounded-full text-white transition-transform duration-150 active:scale-90"
        >
          <Plus className="h-6 w-6" />
        </button>
      </div>
    </nav>
  );
}
