"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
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

function getActiveTabIndex(pathname: string, mobileMenuOpen: boolean): number {
  if (mobileMenuOpen) return 3;
  if (pathname === "/") return 0;
  if (pathname.startsWith("/daily")) return 1;
  if (pathname.startsWith("/tasks")) return 2;
  return 3;
}

export function MobileFloatingNav({
  pathname,
  mobileMenuOpen,
  onOpenQuickAdd,
  onOpenMenu,
}: MobileFloatingNavProps) {
  const [compact, setCompact] = useState(false);
  const lastYRef = useRef(0);

  const activeIndex = getActiveTabIndex(pathname, mobileMenuOpen);

  useEffect(() => {
    setCompact(false);
    lastYRef.current = window.scrollY;
  }, [pathname]);

  useEffect(() => {
    if (mobileMenuOpen) {
      setCompact(false);
    }
  }, [mobileMenuOpen]);

  useEffect(() => {
    function handleScroll() {
      const currentY = window.scrollY;
      const docHeight = document.documentElement.scrollHeight;
      const nearBottom = window.innerHeight + currentY >= docHeight - 40;

      if (currentY <= 36 || nearBottom) {
        setCompact(false);
        lastYRef.current = currentY;
        return;
      }

      const delta = currentY - lastYRef.current;
      if (delta > 16 && currentY > 64) {
        setCompact(true);
        lastYRef.current = currentY;
      } else if (delta < -14) {
        setCompact(false);
        lastYRef.current = currentY;
      }
    }

    lastYRef.current = window.scrollY;
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const tabs = [
    {
      key: "home",
      href: "/",
      label: "داشبورد",
      Icon: LayoutDashboard,
    },
    {
      key: "daily",
      href: "/daily",
      label: "امروز",
      Icon: CalendarCheck2,
    },
    {
      key: "tasks",
      href: "/tasks",
      label: "کانبان",
      Icon: KanbanSquare,
    },
    {
      key: "menu",
      href: null,
      label: "منو",
      Icon: Menu,
    },
  ] as const;

  return (
    <nav
      aria-label="ناوبری موبایل"
      className="no-print lg:hidden fixed bottom-0 inset-x-0 z-40 pointer-events-none px-3.5 pt-4 pb-[calc(0.65rem+env(safe-area-inset-bottom,0px))] bg-gradient-to-t from-slate-50/85 via-slate-50/35 to-transparent dark:from-slate-950/85 dark:via-slate-950/35"
    >
      <div className="mx-auto flex max-w-md items-center gap-2.5">
        {/* Main 4-Tab Floating Liquid Glass Pill */}
        <div
          className={cn(
            "liquid-glass-dock pointer-events-auto relative flex-1 rounded-full p-1.5 transition-[height] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
            compact ? "h-[48px]" : "h-[62px]"
          )}
        >
          <div className="relative grid h-full w-full grid-cols-4 items-center">
            {/* Sliding Liquid Glass Active Indicator */}
            <div
              aria-hidden="true"
              className="liquid-glass-pill pointer-events-none absolute inset-y-0 right-0 w-1/4 rounded-full transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{ transform: `translateX(-${activeIndex * 100}%)` }}
            />

            {tabs.map((tab, idx) => {
              const active = activeIndex === idx;
              const Icon = tab.Icon;

              const inner = (
                <>
                  <Icon
                    className={cn(
                      "shrink-0 transition-all duration-200",
                      compact ? "h-5 w-5" : "h-[19px] w-[19px]",
                      active
                        ? "text-blue-600 dark:text-blue-300 stroke-[2.3]"
                        : "text-slate-600 dark:text-slate-300/85"
                    )}
                  />
                  <span
                    className={cn(
                      "overflow-hidden whitespace-nowrap text-[10.5px] leading-none transition-all duration-200",
                      compact
                        ? "mt-0 max-h-0 opacity-0"
                        : "mt-1 max-h-4 opacity-100",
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
          className={cn(
            "liquid-glass-fab pointer-events-auto flex shrink-0 items-center justify-center rounded-full text-white transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-90",
            compact ? "h-[48px] w-[48px]" : "h-[62px] w-[62px]"
          )}
        >
          <Plus
            className={cn(
              "transition-transform duration-200",
              compact ? "h-5 w-5" : "h-6 w-6"
            )}
          />
        </button>
      </div>
    </nav>
  );
}
