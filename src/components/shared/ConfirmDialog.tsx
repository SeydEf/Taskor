"use client";

import { useState, type ReactNode } from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/primitives";
import { ResponsiveSheet } from "@/components/ui/ResponsiveSheet";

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

      <ResponsiveSheet
        open={open}
        onClose={() => !pending && setOpen(false)}
        title={
          <span className="inline-flex items-center gap-2 text-rose-600 dark:text-rose-400">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span className="text-slate-900 dark:text-white">{title}</span>
          </span>
        }
        maxWidthClass="sm:max-w-sm"
        zIndexClass="z-[60]"
        footer={
          <div className="flex items-center gap-2 sm:justify-end">
            <Button
              type="button"
              variant="outline"
              className="h-11 flex-1 sm:h-9 sm:flex-none"
              disabled={pending}
              onClick={() => setOpen(false)}
            >
              انصراف
            </Button>
            <Button
              type="button"
              variant="danger"
              className="h-11 flex-1 sm:h-9 sm:flex-none"
              disabled={pending}
              onClick={handleConfirm}
            >
              {pending ? "در حال انجام..." : confirmLabel}
            </Button>
          </div>
        }
      >
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-6">
          {description}
        </p>
      </ResponsiveSheet>
    </>
  );
}
