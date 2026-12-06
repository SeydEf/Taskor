"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, X } from "lucide-react";
import { normalizePersianInput } from "@/lib/persian";
import { cn } from "@/lib/utils";

export interface SearchableOption {
  id: string;
  label: string;
}

interface SearchableSelectProps {
  name?: string;
  id?: string;
  options: SearchableOption[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  emptyLabel?: string;
  noResultsLabel?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
}

export function filterSearchableOptions<T extends SearchableOption>(
  options: T[],
  query: string
): T[] {
  const normalizedQuery = normalizePersianInput(query).toLowerCase();
  if (!normalizedQuery) return options;
  const tokens = normalizedQuery.split(/\s+/).filter(Boolean);
  return options.filter((opt) => {
    const normalizedLabel = normalizePersianInput(opt.label).toLowerCase();
    return tokens.every((token) => normalizedLabel.includes(token));
  });
}

export function SearchableSelect({
  name,
  id,
  options,
  value,
  defaultValue = "",
  onChange,
  placeholder = "جست‌وجو و انتخاب...",
  emptyLabel,
  noResultsLabel = "موردی یافت نشد",
  required,
  disabled,
  className,
}: SearchableSelectProps) {
  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState(defaultValue);
  const currentValue = isControlled ? value : internalValue;

  useEffect(() => {
    if (!isControlled) {
      setInternalValue(defaultValue);
    }
  }, [defaultValue, isControlled]);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [highlightedIndex, setHighlightedIndex] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listboxId = useId();

  const selectedOption = useMemo(
    () => options.find((opt) => opt.id === currentValue),
    [options, currentValue]
  );

  const filteredOptions = useMemo(
    () => filterSearchableOptions(options, query),
    [options, query]
  );

  const showEmptyOption = Boolean(
    emptyLabel !== undefined && !normalizePersianInput(query)
  );

  const menuItems = useMemo(() => {
    const list: Array<{ id: string; label: string; isEmpty?: boolean }> = [];
    if (showEmptyOption && emptyLabel !== undefined) {
      list.push({ id: "", label: emptyLabel, isEmpty: true });
    }
    for (const opt of filteredOptions) {
      list.push(opt);
    }
    return list;
  }, [showEmptyOption, emptyLabel, filteredOptions]);

  useEffect(() => {
    if (!inputRef.current) return;
    inputRef.current.setCustomValidity(
      required && !currentValue ? "لطفاً یک مورد را انتخاب کنید." : ""
    );
  }, [required, currentValue]);

  useEffect(() => {
    if (!open) return;
    function handleClickOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
        setQuery("");
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  function commitValue(nextId: string) {
    if (!isControlled) setInternalValue(nextId);
    onChange?.(nextId);
    setOpen(false);
    setQuery("");
  }

  function handleOpen() {
    if (disabled) return;
    setOpen(true);
    setQuery("");
    setHighlightedIndex(0);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (disabled) return;
    if (!open) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        handleOpen();
      }
      return;
    }

    if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
      setQuery("");
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (menuItems.length > 0) {
        setHighlightedIndex((i) => (i + 1) % menuItems.length);
      }
      return;
    }

    if (e.key === "ArrowUp") {
      e.preventDefault();
      if (menuItems.length > 0) {
        setHighlightedIndex(
          (i) => (i - 1 + menuItems.length) % menuItems.length
        );
      }
      return;
    }

    if (e.key === "Enter") {
      e.preventDefault();
      const target =
        menuItems[highlightedIndex] ??
        (filteredOptions.length === 1 ? filteredOptions[0] : undefined);
      if (target) {
        commitValue(target.id);
      }
    }
  }

  const showClearButton = Boolean(
    !disabled && emptyLabel !== undefined && currentValue !== ""
  );

  const displayValue = open ? query : (selectedOption?.label ?? "");
  const inputPlaceholder = open
    ? (selectedOption?.label ?? emptyLabel ?? placeholder)
    : (emptyLabel ?? placeholder);

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      {name && <input type="hidden" name={name} value={currentValue} />}

      <div className="relative flex items-center">
        <input
          ref={inputRef}
          id={id}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listboxId}
          aria-autocomplete="list"
          autoComplete="off"
          disabled={disabled}
          value={displayValue}
          placeholder={inputPlaceholder}
          onFocus={handleOpen}
          onBlur={(e) => {
            if (!containerRef.current?.contains(e.relatedTarget as Node)) {
              setOpen(false);
              setQuery("");
            }
          }}
          onClick={() => {
            if (!open) handleOpen();
          }}
          onChange={(e) => {
            if (!open) setOpen(true);
            setQuery(e.target.value);
            setHighlightedIndex(0);
          }}
          onKeyDown={handleKeyDown}
          className="flex h-10 w-full rounded-xl border border-slate-200 bg-white px-3 pe-14 py-2 text-sm text-slate-900 placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-400"
        />

        {showClearButton && (
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.stopPropagation();
              commitValue("");
            }}
            aria-label="پاک کردن انتخاب"
            className="absolute end-8 rounded p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}

        <button
          type="button"
          tabIndex={-1}
          disabled={disabled}
          onClick={() => {
            if (open) {
              setOpen(false);
              setQuery("");
            } else {
              handleOpen();
              inputRef.current?.focus();
            }
          }}
          aria-label="باز کردن فهرست"
          className="absolute end-2.5 rounded p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
        >
          <ChevronDown
            className={cn(
              "h-4 w-4 transition-transform",
              open && "rotate-180"
            )}
          />
        </button>
      </div>

      {open && (
        <div
          id={listboxId}
          role="listbox"
          className="absolute z-50 mt-1.5 max-h-60 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-xl dark:border-slate-700 dark:bg-slate-900"
        >
          {menuItems.length === 0 ? (
            <div className="px-3 py-2 text-xs text-slate-500 dark:text-slate-400">
              {noResultsLabel}
            </div>
          ) : (
            menuItems.map((item, idx) => {
              const isSelected = item.id === currentValue;
              const isHighlighted = idx === highlightedIndex;
              return (
                <button
                  key={item.id || "__empty__"}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onMouseDown={(e) => {
                    // Prevent input blur before selection completes
                    e.preventDefault();
                    commitValue(item.id);
                  }}
                  onMouseEnter={() => setHighlightedIndex(idx)}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-right text-sm transition-colors cursor-pointer",
                    isHighlighted
                      ? "bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-white"
                      : "text-slate-700 dark:text-slate-200",
                    isSelected && "font-semibold text-blue-600 dark:text-blue-400",
                    item.isEmpty && "text-slate-500 dark:text-slate-400"
                  )}
                >
                  <span className="truncate">{item.label}</span>
                  {isSelected && <Check className="h-3.5 w-3.5 shrink-0" />}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
