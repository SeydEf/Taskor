"use client";

import { useState, type ReactNode } from "react";
import { AlertTriangle, X } from "lucide-react";
import { Button } from "@/components/ui/primitives";

interface ConfirmDialogProps {
  triggerLabel?: string;
  triggerIcon?: ReactNode;
  triggerAriaLabel?: string;
  triggerClassName?: string;
  triggerVariant?: "danger" | "outline" | "ghost" | "secondary";
  triggerSize?: "sm" | "md" | "icon";
  title: string;
  description: string;
  confirmLabel?: string;
  onConfirm: () => Promise<void> | void;
}

export function ConfirmDialog({
  triggerLabel,
  triggerIcon,
  triggerAriaLabel,
  triggerClassName,
  triggerVariant = "outline",
  triggerSize = "sm",
  title,
  description,
  confirmLabel = "تایید",
  onConfirm,
}: ConfirmDialogProps) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);

  async function handleConfirm() {
    setPending(true);
    try {
      await onConfirm();
      setOpen(false);
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <Button
        type="button"
        variant={triggerVariant}
        size={triggerSize}
        className={triggerClassName}
        aria-label={triggerAriaLabel ?? triggerLabel}
        title={triggerAriaLabel ?? triggerLabel}
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
      >
        {triggerIcon}
        {triggerLabel && <span>{triggerLabel}</span>}
      </Button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => !pending && setOpen(false)}
          />
          <div className="relative w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-2 mb-3">
              <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400">
                <AlertTriangle className="h-5 w-5 shrink-0" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {title}
                </h3>
              </div>
              <button
                type="button"
                disabled={pending}
                onClick={() => setOpen(false)}
                className="text-slate-400 hover:text-slate-600"
                aria-label="بستن"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-6 mb-5">
              {description}
            </p>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={pending}
                onClick={() => setOpen(false)}
              >
                انصراف
              </Button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                disabled={pending}
                onClick={handleConfirm}
              >
                {pending ? "در حال انجام..." : confirmLabel}
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
