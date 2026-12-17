"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  format,
  isSameDay,
  isValid,
  parse,
  startOfMonth,
  subMonths,
} from "date-fns-jalali";
import { faIR } from "date-fns-jalali/locale";
import { CalendarDays, ChevronLeft, ChevronRight, X } from "lucide-react";
import { toPersianDigits } from "@/lib/persian";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/primitives";

interface JalaliDatePickerProps {
  name?: string;
  id?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (jalaliValue: string) => void;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
}

const WEEKDAY_HEADERS = ["ش", "ی", "د", "س", "چ", "پ", "ج"];

// JS getDay() -> Saturday=0 .. Friday=6 offset for Persian calendar grid
function persianGridOffset(date: Date): number {
  return (date.getDay() + 1) % 7;
}

export function JalaliDatePicker({
  name,
  id,
  value,
  defaultValue = "",
  onChange,
  placeholder = "انتخاب تاریخ شمسی",
  required,
  disabled,
  className,
}: JalaliDatePickerProps) {
  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState(defaultValue);
  const currentValue = isControlled ? value : internalValue;

  const [open, setOpen] = useState(false);
  const [popoverStyle, setPopoverStyle] = useState<{
    top: number;
    left: number;
    width: number;
  } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const updatePosition = useCallback(() => {
    const trigger = containerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const popWidth = Math.min(288, window.innerWidth - 16);
    const popHeight = popoverRef.current?.offsetHeight || 320;
    const gap = 6;
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;

    let top: number;
    if (spaceBelow >= popHeight + gap || spaceBelow >= spaceAbove) {
      top = Math.min(rect.bottom + gap, window.innerHeight - popHeight - 8);
    } else {
      top = Math.max(8, rect.top - popHeight - gap);
    }
    top = Math.max(8, top);

    // RTL-friendly: align right edge of popover with trigger's right edge, clamped to viewport
    const left = Math.max(
      8,
      Math.min(rect.right - popWidth, window.innerWidth - popWidth - 8)
    );

    setPopoverStyle({ top, left, width: popWidth });
  }, []);

  const selectedDate = useMemo(() => {
    if (!currentValue) return null;
    const parsed = parse(currentValue, "yyyy/MM/dd", new Date(2000, 0, 1));
    return isValid(parsed) ? parsed : null;
  }, [currentValue]);

  const [viewMonth, setViewMonth] = useState<Date>(
    () => selectedDate ?? new Date()
  );

  useEffect(() => {
    if (selectedDate) {
      setViewMonth(selectedDate);
    }
  }, [selectedDate]);

  useLayoutEffect(() => {
    if (!open) {
      setPopoverStyle(null);
      return;
    }
    updatePosition();
  }, [open, viewMonth, updatePosition]);

  useEffect(() => {
    if (!open) return;
    function handleClickOutside(e: MouseEvent) {
      const target = e.target as Node;
      if (
        !containerRef.current?.contains(target) &&
        !popoverRef.current?.contains(target)
      ) {
        setOpen(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.stopImmediatePropagation();
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleKeyDown, true);
    window.addEventListener("scroll", updatePosition, true);
    window.addEventListener("resize", updatePosition);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown, true);
      window.removeEventListener("scroll", updatePosition, true);
      window.removeEventListener("resize", updatePosition);
    };
  }, [open, updatePosition]);

  const days = useMemo(() => {
    const start = startOfMonth(viewMonth);
    const end = endOfMonth(viewMonth);
    return eachDayOfInterval({ start, end });
  }, [viewMonth]);

  const leadingBlanks = useMemo(
    () => persianGridOffset(startOfMonth(viewMonth)),
    [viewMonth]
  );

  function commitValue(next: string) {
    if (!isControlled) setInternalValue(next);
    onChange?.(next);
  }

  function handleSelectDay(day: Date) {
    commitValue(format(day, "yyyy/MM/dd"));
    setOpen(false);
  }

  const today = new Date();

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      {name && (
        <input
          type="hidden"
          name={name}
          value={currentValue}
          required={required}
        />
      )}

      <div className="relative flex items-center">
        <button
          id={id}
          type="button"
          disabled={disabled}
          onClick={() => {
            if (!disabled) setOpen((o) => !o);
          }}
          className={cn(
            "flex h-10 w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-3 text-sm text-right transition-colors hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900",
            currentValue
              ? "text-slate-900 dark:text-slate-100"
              : "text-slate-400 dark:text-slate-500"
          )}
        >
          <span className="truncate">
            {currentValue ? toPersianDigits(currentValue) : placeholder}
          </span>
          <CalendarDays className="h-4 w-4 text-slate-400 shrink-0" />
        </button>

        {currentValue && !disabled && (
          <button
            type="button"
            onClick={() => commitValue("")}
            aria-label="پاک کردن تاریخ"
            className="absolute end-8 rounded p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={popoverRef}
            dir="rtl"
            style={
              popoverStyle
                ? {
                    top: popoverStyle.top,
                    left: popoverStyle.left,
                    width: popoverStyle.width,
                  }
                : { top: -9999, left: -9999, width: 288, visibility: "hidden" }
            }
            className="fixed z-[80] rounded-2xl border border-slate-200 bg-white p-3 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
          >
          <div className="mb-2 flex items-center justify-between">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => setViewMonth((m) => subMonths(m, 1))}
              aria-label="ماه قبل"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>

            <span className="text-sm font-bold text-slate-900 dark:text-white">
              {toPersianDigits(format(viewMonth, "MMMM yyyy", { locale: faIR }))}
            </span>

            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => setViewMonth((m) => addMonths(m, 1))}
              aria-label="ماه بعد"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-xs text-slate-500 mb-1">
            {WEEKDAY_HEADERS.map((w) => (
              <div key={w} className="py-1 font-medium">
                {w}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1 text-center">
            {Array.from({ length: leadingBlanks }).map((_, idx) => (
              <div key={`b-${idx}`} />
            ))}
            {days.map((day) => {
              const isSelected = selectedDate ? isSameDay(day, selectedDate) : false;
              const isToday = isSameDay(day, today);
              return (
                <button
                  key={day.toISOString()}
                  type="button"
                  onClick={() => handleSelectDay(day)}
                  className={cn(
                    "h-8 w-8 mx-auto rounded-lg text-xs font-medium transition-colors cursor-pointer",
                    isSelected
                      ? "bg-blue-600 text-white"
                      : isToday
                        ? "border border-blue-500 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-500/10"
                        : "text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                  )}
                >
                  {toPersianDigits(format(day, "d"))}
                </button>
              );
            })}
          </div>

          <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 flex justify-between">
            <button
              type="button"
              onClick={() => handleSelectDay(today)}
              className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
            >
              امروز
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-xs text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
            >
              بستن
            </button>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
