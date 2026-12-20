"use client";

import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

interface ResponsiveSheetProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  headerBadge?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  maxWidthClass?: string;
  bodyClassName?: string;
  zIndexClass?: string;
}

/**
 * Bottom sheet on mobile (< sm) and centered modal on larger screens.
 */
export function ResponsiveSheet({
  open,
  onClose,
  title,
  subtitle,
  headerBadge,
  footer,
  children,
  maxWidthClass = "sm:max-w-lg",
  bodyClassName,
  zIndexClass = "z-50",
}: ResponsiveSheetProps) {
  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      className={cn(
        "no-print fixed inset-0 flex items-end justify-center sm:items-center sm:p-4",
        zIndexClass
      )}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="sheet-backdrop-in fixed inset-0 bg-black/50 backdrop-blur-[1px]"
        onClick={onClose}
      />
      <div
        className={cn(
          "sheet-enter-up relative flex w-full max-h-[92dvh] sm:max-h-[90vh] flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900 sm:rounded-2xl",
          maxWidthClass
        )}
      >
        {/* Mobile grabber handle */}
        <div className="flex justify-center pt-2.5 pb-1 sm:hidden">
          <span className="h-1.5 w-10 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        {/* Sticky Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-4 py-3 dark:border-slate-800 sm:px-5 sm:py-4">
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {title}
              </h2>
              {headerBadge}
            </div>
            {subtitle && (
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {subtitle}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div
          className={cn(
            "sheet-scroll flex-1 px-4 py-4 sm:px-5",
            !footer && "pb-[calc(1rem+env(safe-area-inset-bottom,0px))] sm:pb-4",
            bodyClassName
          )}
        >
          {children}
        </div>

        {/* Sticky Footer */}
        {footer && (
          <div className="border-t border-slate-100 bg-slate-50/90 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] dark:border-slate-800 dark:bg-slate-900/95 sm:px-5 sm:py-3.5">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
