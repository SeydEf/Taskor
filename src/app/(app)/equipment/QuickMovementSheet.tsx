"use client";

import { useActionState, useEffect, useState } from "react";
import { ArrowLeftRight, Check } from "lucide-react";
import type { EquipmentStatus } from "@prisma/client";
import { EQUIPMENT_STATUS_LABELS } from "@/lib/labels";
import { cn } from "@/lib/utils";
import type { ActionState } from "@/modules/auth/actions";
import { recordEquipmentMovementAction } from "@/modules/equipment/actions";
import { Badge, Button, Input, Textarea } from "@/components/ui/primitives";
import { ResponsiveSheet } from "@/components/ui/ResponsiveSheet";

export const MOVEMENT_TYPES = [
  "تغییر وضعیت",
  "انتقال محل",
  "تحویل به تعمیرکار",
  "تحویل به کارفرما",
  "مرجوعی",
] as const;

const INITIAL_STATE: ActionState = {};

export interface MovementTargetEquipment {
  id: string;
  name: string;
  trackingCode: string;
  status: EquipmentStatus;
  storageLocation: string | null;
  deliveredBy?: string | null;
  receivedBy?: string | null;
}

interface QuickMovementFormBodyProps {
  equipment: MovementTargetEquipment;
  onSuccess?: () => void;
  formId?: string;
  hideSubmitButton?: boolean;
  onPendingChange?: (pending: boolean) => void;
}

/**
 * Shared 1-tap status & movement form body used in both the mobile quick sheet
 * and the equipment detail / inspector panels.
 */
export function QuickMovementFormBody({
  equipment,
  onSuccess,
  formId,
  hideSubmitButton = false,
  onPendingChange,
}: QuickMovementFormBodyProps) {
  const [state, formAction, pending] = useActionState(
    recordEquipmentMovementAction,
    INITIAL_STATE
  );
  const [selectedStatus, setSelectedStatus] = useState<EquipmentStatus>(
    equipment.status
  );
  const [movementType, setMovementType] = useState<string>(MOVEMENT_TYPES[0]);
  const [toLocation, setToLocation] = useState<string>(
    equipment.storageLocation ?? ""
  );
  const [deliveredBy, setDeliveredBy] = useState<string>(
    equipment.deliveredBy ?? ""
  );
  const [handoverPerson, setHandoverPerson] = useState<string>(
    equipment.receivedBy ?? ""
  );
  const [notes, setNotes] = useState<string>("");

  useEffect(() => {
    setSelectedStatus(equipment.status);
    setToLocation(equipment.storageLocation ?? "");
    setDeliveredBy(equipment.deliveredBy ?? "");
    setHandoverPerson(equipment.receivedBy ?? "");
    setNotes("");
    setMovementType(MOVEMENT_TYPES[0]);
  }, [
    equipment.id,
    equipment.status,
    equipment.storageLocation,
    equipment.deliveredBy,
    equipment.receivedBy,
  ]);

  useEffect(() => {
    onPendingChange?.(pending);
  }, [pending, onPendingChange]);

  useEffect(() => {
    if (state.success) {
      onSuccess?.();
    }
  }, [state.success, onSuccess]);

  return (
    <form id={formId} action={formAction} className="space-y-4">
      <input type="hidden" name="equipmentId" value={equipment.id} />
      <input type="hidden" name="toStatus" value={selectedStatus} />
      <input type="hidden" name="movementType" value={movementType} />

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            انتخاب وضعیت جدید
          </label>
          <span className="text-[11px] text-slate-400">
            فعلی: {EQUIPMENT_STATUS_LABELS[equipment.status].label}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {(
            Object.entries(EQUIPMENT_STATUS_LABELS) as [
              EquipmentStatus,
              { label: string; className: string },
            ][]
          ).map(([key, meta]) => {
            const active = selectedStatus === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setSelectedStatus(key)}
                className={cn(
                  "flex min-h-11 items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-medium text-right transition-all",
                  active
                    ? "border-blue-600 bg-blue-50/80 text-blue-800 ring-2 ring-blue-500/20 dark:border-blue-400 dark:bg-blue-500/15 dark:text-blue-200"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                )}
              >
                <span className="truncate">{meta.label}</span>
                {active ? (
                  <Check className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
                ) : (
                  <span
                    className={cn(
                      "h-2 w-2 shrink-0 rounded-full",
                      meta.className.split(" ")[0]
                    )}
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2">
        <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
          نوع عملیات
        </label>
        <div className="flex flex-wrap gap-1.5">
          {MOVEMENT_TYPES.map((type) => {
            const active = movementType === type;
            return (
              <button
                key={type}
                type="button"
                onClick={() => setMovementType(type)}
                className={cn(
                  "min-h-9 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors",
                  active
                    ? "border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-slate-900"
                    : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-300"
                )}
              >
                {type}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-1">
        <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
          محل نگهداری جدید
        </label>
        <Input
          name="toLocation"
          value={toLocation}
          onChange={(e) => setToLocation(e.target.value)}
          placeholder="مثلاً میز تعمیرات ۲، انبار..."
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            تحویل‌دهنده
          </label>
          <Input
            name="deliveredBy"
            value={deliveredBy}
            onChange={(e) => setDeliveredBy(e.target.value)}
            placeholder="نام شخص تحویل‌دهنده..."
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            تحویل‌گیرنده / مسئول
          </label>
          <Input
            name="handoverPerson"
            value={handoverPerson}
            onChange={(e) => setHandoverPerson(e.target.value)}
            placeholder="نام شخص یا تعمیرکار..."
          />
        </div>
      </div>

      <div className="space-y-1">
        <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
          توضیحات (اختیاری)
        </label>
        <Textarea
          name="notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="min-h-[72px]"
          placeholder="شرح اقدام انجام‌شده یا علت تغییر وضعیت..."
        />
      </div>

      {state.error && (
        <div className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
          {state.error}
        </div>
      )}
      {state.success && (
        <div className="rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
          {state.success}
        </div>
      )}

      {!hideSubmitButton && (
        <Button type="submit" disabled={pending} className="w-full h-11">
          <ArrowLeftRight className="h-4 w-4" />
          <span>{pending ? "در حال ثبت..." : "ثبت گردش تجهیز"}</span>
        </Button>
      )}
    </form>
  );
}

interface QuickMovementSheetProps {
  equipment: MovementTargetEquipment | null;
  onClose: () => void;
}

export function QuickMovementSheet({
  equipment,
  onClose,
}: QuickMovementSheetProps) {
  const [pending, setPending] = useState(false);

  if (!equipment) {
    return null;
  }

  const currentStatusMeta = EQUIPMENT_STATUS_LABELS[equipment.status];
  const formId = `quick-move-form-${equipment.id}`;

  return (
    <ResponsiveSheet
      open={Boolean(equipment)}
      onClose={onClose}
      title="ثبت گردش و تغییر وضعیت"
      subtitle={
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          <span className="font-semibold text-slate-700 dark:text-slate-200">
            {equipment.name}
          </span>
          <span className="font-mono text-[11px]" dir="ltr">
            ({equipment.trackingCode})
          </span>
        </div>
      }
      headerBadge={
        <Badge className={currentStatusMeta.className}>
          {currentStatusMeta.label}
        </Badge>
      }
      footer={
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            className="h-11 flex-1 sm:flex-none"
            onClick={onClose}
            disabled={pending}
          >
            انصراف
          </Button>
          <Button
            type="submit"
            form={formId}
            disabled={pending}
            className="h-11 flex-[2] sm:flex-1"
          >
            <ArrowLeftRight className="h-4 w-4" />
            <span>{pending ? "در حال ثبت..." : "ثبت گردش دائمی"}</span>
          </Button>
        </div>
      }
    >
      <QuickMovementFormBody
        key={equipment.id}
        equipment={equipment}
        formId={formId}
        hideSubmitButton
        onPendingChange={setPending}
        onSuccess={onClose}
      />
    </ResponsiveSheet>
  );
}
