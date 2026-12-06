"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import {
  getSmartBackLabel,
  readNavStack,
  recordNavigation,
  resolveSmartBackTarget,
  writeNavStack,
} from "@/lib/nav-history";

export function NavigationHistoryTracker() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const search = searchParams.toString();

  useEffect(() => {
    const url = search ? `${pathname}?${search}` : pathname;
    recordNavigation(pathname, url);
  }, [pathname, search]);

  return null;
}

interface SmartBackButtonProps {
  fallbackHref: string;
  fallbackLabel: string;
}

export function SmartBackButton({
  fallbackHref,
  fallbackLabel,
}: SmartBackButtonProps) {
  const pathname = usePathname();
  const [target, setTarget] = useState<{
    href: string;
    label: string;
    index: number | null;
  }>({
    href: fallbackHref,
    label: fallbackLabel,
    index: null,
  });

  useEffect(() => {
    function syncTarget() {
      const stack = readNavStack();
      const resolved = resolveSmartBackTarget(stack, pathname);
      if (resolved) {
        setTarget({
          href: resolved.entry.url,
          label: getSmartBackLabel(resolved.entry.url, fallbackLabel),
          index: resolved.index,
        });
      } else {
        setTarget({
          href: fallbackHref,
          label: fallbackLabel,
          index: null,
        });
      }
    }

    syncTarget();
    window.addEventListener("taskor:nav", syncTarget);
    return () => window.removeEventListener("taskor:nav", syncTarget);
  }, [pathname, fallbackHref, fallbackLabel]);

  function handleBackClick() {
    if (target.index === null) return;
    const stack = readNavStack();
    writeNavStack(stack.slice(0, target.index + 1));
  }

  return (
    <Link
      href={target.href}
      onClick={handleBackClick}
      className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
    >
      <ArrowRight className="h-3.5 w-3.5" />
      <span>{target.label}</span>
    </Link>
  );
}
