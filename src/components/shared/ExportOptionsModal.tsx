"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, RotateCcw, X } from "lucide-react";
import type { SelectableFieldOption } from "@/lib/export-columns";
import { toPersianDigits } from "@/lib/persian";
import { Button } from "@/components/ui/primitives";

interface FieldItemState extends SelectableFieldOption {
  checked: boolean;
}

interface StoredFieldPrefs {
  order: string[];
  selected: string[];
}

function buildDefaultState(options: SelectableFieldOption[]): FieldItemState[] {
  return options.map((o) => ({
    ...o,
    checked: o.defaultSelected ?? true,
  }));
}

function loadInitialState(
  options: SelectableFieldOption[],
  storageKey: string
): FieldItemState[] {
  if (typeof window === "undefined") return buildDefaultState(options);
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return buildDefaultState(options);
    const parsed = JSON.parse(raw) as Partial<StoredFieldPrefs>;
    if (!Array.isArray(parsed.order) || !Array.isArray(parsed.selected)) {
      return buildDefaultState(options);
    }

    const byKey = new Map(options.map((o) => [o.key, o]));
    const selectedSet = new Set(parsed.selected);
    const result: FieldItemState[] = [];
    const seen = new Set<string>();

    for (const key of parsed.order) {
      const opt = byKey.get(key);
      if (opt && !seen.has(key)) {
        seen.add(key);
        result.push({ ...opt, checked: selectedSet.has(key) });
      }
    }
    for (const opt of options) {
      if (!seen.has(opt.key)) {
        result.push({ ...opt, checked: opt.defaultSelected ?? true });
      }
    }
    return result;
  } catch {
    return buildDefaultState(options);
  }
}

interface ExportOptionsModalProps {
  open: boolean;
  title: string;
  confirmLabel: string;
  storageKey: string;
  options: SelectableFieldOption[];
  allowReorder?: boolean;
  pending?: boolean;
  error?: string | null;
  onClose: () => void;
  onConfirm: (selectedKeys: string[]) => void;
}

export function ExportOptionsModal(props: ExportOptionsModalProps) {
  if (!props.open) return null;
  return (
    <ExportOptionsModalContent
      key={`${props.storageKey}-${props.confirmLabel}`}
      {...props}
    />
  );
}

function ExportOptionsModalContent({
  title,
  confirmLabel,
  storageKey,
  options,
  allowReorder = true,
  pending = false,
  error,
  onClose,
  onConfirm,
}: ExportOptionsModalProps) {
  const [items, setItems] = useState<FieldItemState[]>(() =>
    loadInitialState(options, storageKey)
  );

  const selectedKeys = items.filter((i) => i.checked).map((i) => i.key);

  function toggleItem(key: string) {
    setItems((prev) =>
      prev.map((item) =>
        item.key === key ? { ...item, checked: !item.checked } : item
      )
    );
  }

  function moveItem(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= items.length) return;
    setItems((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(target, 0, moved);
      return copy;
    });
  }

  function selectAll() {
    setItems((prev) => prev.map((item) => ({ ...item, checked: true })));
  }

  function resetDefaults() {
    setItems(buildDefaultState(options));
  }

  function handleSubmit() {
    if (selectedKeys.length === 0) return;
    try {
      const prefs: StoredFieldPrefs = {
        order: items.map((i) => i.key),
        selected: selectedKeys,
      };
      window.localStorage.setItem(storageKey, JSON.stringify(prefs));
    } catch {
      // Ignore storage quota / privacy mode errors
    }
    onConfirm(selectedKeys);
  }

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/50" onClick={onClose} />
      <div className="relative w-full max-w-md max-h-[90vh] flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600"
            aria-label="بستن"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-slate-100 dark:border-slate-800 text-xs">
          <span className="text-slate-500">
            {toPersianDigits(selectedKeys.length)} از{" "}
            {toPersianDigits(items.length)} مورد انتخاب شده
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={selectAll}
              className="text-blue-600 hover:underline dark:text-blue-400 cursor-pointer"
            >
              انتخاب همه
            </button>
            <span className="text-slate-300">|</span>
            <button
              type="button"
              onClick={resetDefaults}
              className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              <span>پیش‌فرض</span>
            </button>
          </div>
        </div>

        <ul className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 pe-1">
          {items.map((item, idx) => (
            <li
              key={item.key}
              className="flex items-center justify-between gap-2 py-2 text-sm"
            >
              <label className="flex items-center gap-2.5 flex-1 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={() => toggleItem(item.key)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span className="text-slate-800 dark:text-slate-200">
                  {item.label}
                </span>
              </label>

              {allowReorder && (
                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveItem(idx, -1)}
                    aria-label={`انتقال ${item.label} به بالا`}
                    className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30 disabled:pointer-events-none dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === items.length - 1}
                    onClick={() => moveItem(idx, 1)}
                    aria-label={`انتقال ${item.label} به پایین`}
                    className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30 disabled:pointer-events-none dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>

        {selectedKeys.length === 0 && (
          <p className="mt-2 text-xs text-rose-600 dark:text-rose-400">
            حداقل یک مورد را انتخاب کنید.
          </p>
        )}

        {error && (
          <p className="mt-2 text-xs text-rose-600 dark:text-rose-400">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2 pt-3 mt-3 border-t border-slate-100 dark:border-slate-800">
          <Button type="button" variant="outline" onClick={onClose}>
            انصراف
          </Button>
          <Button
            type="button"
            disabled={pending || selectedKeys.length === 0}
            onClick={handleSubmit}
          >
            {pending ? "در حال آماده‌سازی..." : confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
