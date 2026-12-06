"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

export type FilterPrimitive = string | boolean;
export type FilterRecord = Record<string, FilterPrimitive>;

export function buildFilterUrl(
  basePath: string,
  filters: FilterRecord,
  fixedParams?: Record<string, string | undefined>,
  defaults?: Partial<FilterRecord>
): string {
  const params = new URLSearchParams();
  if (fixedParams) {
    for (const [k, v] of Object.entries(fixedParams)) {
      if (v) params.set(k, v);
    }
  }
  for (const [k, v] of Object.entries(filters)) {
    const def = defaults?.[k];
    if (typeof v === "boolean") {
      if (v && v !== def) params.set(k, "1");
    } else if (v && v !== def) {
      params.set(k, v);
    }
  }
  const qs = params.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

export function hasAnyActiveFilter(
  filters: FilterRecord,
  defaults?: Partial<FilterRecord>
): boolean {
  return Object.entries(filters).some(([k, v]) => {
    const def = defaults?.[k] ?? (typeof v === "boolean" ? false : "");
    return v !== def;
  });
}

interface UseLiveFiltersOptions<T extends FilterRecord> {
  basePath: string;
  initialFilters: T;
  fixedParams?: Record<string, string | undefined>;
  defaults?: Partial<T>;
  debounceMs?: number;
}

export function useLiveFilters<T extends FilterRecord>({
  basePath,
  initialFilters,
  fixedParams,
  defaults,
  debounceMs = 300,
}: UseLiveFiltersOptions<T>) {
  const router = useRouter();
  const [values, setValues] = useState<T>(initialFilters);
  const valuesRef = useRef<T>(initialFilters);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const editingKeysRef = useRef<Set<string>>(new Set());

  const fixedKey = JSON.stringify(fixedParams ?? {});
  const initialKey = JSON.stringify(initialFilters);

  useEffect(() => {
    setValues((prev) => {
      const next = { ...prev } as T;
      for (const [k, v] of Object.entries(initialFilters)) {
        if (editingKeysRef.current.has(k)) {
          if (v === valuesRef.current[k]) {
            editingKeysRef.current.delete(k);
          }
          continue;
        }
        (next as FilterRecord)[k] = v;
      }
      valuesRef.current = next;
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialKey]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  function navigate(nextValues: T) {
    const url = buildFilterUrl(basePath, nextValues, fixedParams, defaults);
    router.replace(url, { scroll: false });
  }

  function applyNow(overrideValues?: T) {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    navigate(overrideValues ?? valuesRef.current);
  }

  function setImmediate<K extends keyof T>(key: K, value: T[K]) {
    editingKeysRef.current.delete(String(key));
    const next = { ...valuesRef.current, [key]: value };
    valuesRef.current = next;
    setValues(next);
    applyNow(next);
  }

  function setDebounced<K extends keyof T>(key: K, value: T[K]) {
    editingKeysRef.current.add(String(key));
    const next = { ...valuesRef.current, [key]: value };
    valuesRef.current = next;
    setValues(next);

    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      navigate(valuesRef.current);
    }, debounceMs);
  }

  function clearFilters() {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    editingKeysRef.current.clear();
    const reset = {} as T;
    for (const [k, v] of Object.entries(valuesRef.current)) {
      const def = defaults?.[k];
      (reset as FilterRecord)[k] =
        def !== undefined ? def : typeof v === "boolean" ? false : "";
    }
    valuesRef.current = reset;
    setValues(reset);
    navigate(reset);
  }

  const hasActiveFilters = useMemo(
    () => hasAnyActiveFilter(values, defaults),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [values, fixedKey]
  );

  return {
    values,
    setImmediate,
    setDebounced,
    applyNow,
    clearFilters,
    hasActiveFilters,
  };
}
