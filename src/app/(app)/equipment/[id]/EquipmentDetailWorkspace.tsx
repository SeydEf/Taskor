"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Copy, Edit2, Printer, Trash2 } from "lucide-react";
import { EQUIPMENT_STATUS_LABELS } from "@/lib/labels";
import { toPersianDigits } from "@/lib/persian";
import type { ActionState } from "@/modules/auth/actions";
import {
  archiveEquipmentAction,
  recordEquipmentMovementAction,
} from "@/modules/equipment/actions";
import {
  ActivityFeed,
  type ActivityFeedItem,
} from "@/components/shared/ActivityFeed";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { ExportOptionsModal } from "@/components/shared/ExportOptionsModal";
import { SmartBackButton } from "@/components/shared/SmartBackButton";
import {
  FileAttachmentsCard,
  type AttachmentRow,
} from "@/components/shared/FileAttachmentsCard";
import type { LookupOption } from "@/components/shared/TaskFormModal";
import {
  Badge,
  Button,
  Card,
  Input,
  Select,
  Textarea,
} from "@/components/ui/primitives";
import {
  EquipmentFormModal,
  type EditableEquipment,
} from "../EquipmentFormModal";

interface MovementRow {
  id: string;
  movementType: string;
  fromStatus: keyof typeof EQUIPMENT_STATUS_LABELS | null;
  toStatus: keyof typeof EQUIPMENT_STATUS_LABELS | null;
  fromLocation: string | null;
  toLocation: string | null;
  handoverPerson: string | null;
  notes: string | null;
  createdAtLabel: string;
}

interface EquipmentDetailWorkspaceProps {
  equipment: EditableEquipment & {
    receivedAtLabel: string;
    projectLabel: string | null;
    taskTitle: string | null;
  };
  qrSvg: string;
  movements: MovementRow[];
  attachments: AttachmentRow[];
  activities: ActivityFeedItem[];
  projects: LookupOption[];
  tasks: LookupOption[];
  categories: string[];
  todayJalali: string;
}

const INITIAL_STATE: ActionState = {};

const EQUIPMENT_PRINT_OPTIONS = [
  { key: "basic", label: "مشخصات فنی، ورود و محل نگهداری", defaultSelected: true },
  { key: "fault", label: "شرح خرابی / توضیحات", defaultSelected: true },
  { key: "qr", label: "کد QR و برچسب رهگیری", defaultSelected: true },
  { key: "movements", label: "سوابق گردش و جابه‌جایی تجهیز", defaultSelected: true },
];

export function EquipmentDetailWorkspace({
  equipment,
  qrSvg,
  movements,
  attachments,
  activities,
  projects,
  tasks,
  categories,
  todayJalali,
}: EquipmentDetailWorkspaceProps) {
  const [modalMode, setModalMode] = useState<"edit" | "duplicate" | null>(null);
  const [printOpen, setPrintOpen] = useState(false);
  const [printSections, setPrintSections] = useState<string[]>([
    "basic",
    "fault",
    "qr",
    "movements",
  ]);
  const [moveState, moveAction, movePending] = useActionState(
    recordEquipmentMovementAction,
    INITIAL_STATE
  );

  const st = EQUIPMENT_STATUS_LABELS[equipment.status];

  return (
    <div className="space-y-5">
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <SmartBackButton
            fallbackHref="/equipment"
            fallbackLabel="بازگشت به فهرست تجهیزات"
          />
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              {equipment.name}
            </h1>
            <Badge className="font-mono text-xs">{equipment.trackingCode}</Badge>
            <Badge className={st.className}>{st.label}</Badge>
          </div>
          <p className="text-xs text-slate-500">
            {[equipment.brand, equipment.model, equipment.serialNumber ? `سریال: ${equipment.serialNumber}` : null]
              .filter(Boolean)
              .join(" • ") || "مشخصات فنی تکمیلی ثبت نشده"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => setPrintOpen(true)}
          >
            <Printer className="h-4 w-4" />
            <span>چاپ برچسب / فرم</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => setModalMode("duplicate")}
          >
            <Copy className="h-4 w-4" />
            <span>داپلیکیت</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => setModalMode("edit")}
          >
            <Edit2 className="h-4 w-4" />
            <span>ویرایش</span>
          </Button>
          <ConfirmDialog
            triggerLabel="حذف"
            triggerIcon={<Trash2 className="h-4 w-4 text-rose-500" />}
            triggerVariant="outline"
            triggerSize="md"
            title="حذف تجهیز"
            description={`آیا از حذف تجهیز «${equipment.name}» مطمئن هستید؟`}
            confirmLabel="حذف شود"
            onConfirm={() => archiveEquipmentAction(equipment.id, true)}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Specs Card */}
        <Card
          className={`p-5 lg:col-span-2 space-y-4 ${
            !printSections.includes("basic") && !printSections.includes("fault")
              ? "print:hidden"
              : ""
          }`}
        >
          <div
            className={`space-y-4 ${
              !printSections.includes("basic") ? "print:hidden" : ""
            }`}
          >
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
              <p className="text-slate-500">تاریخ ورود</p>
              <p className="mt-1 font-semibold text-sm">{equipment.receivedAtLabel}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
              <p className="text-slate-500">تعداد</p>
              <p className="mt-1 font-semibold text-sm">{toPersianDigits(equipment.quantity)}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
              <p className="text-slate-500">تحویل‌دهنده</p>
              <p className="mt-1 font-semibold text-sm">{equipment.deliveredBy || "—"}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
              <p className="text-slate-500">محل نگهداری</p>
              <p className="mt-1 font-semibold text-sm">{equipment.storageLocation || "—"}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div>
              <span className="text-xs text-slate-500">پروژه مرتبط: </span>
              {equipment.projectId ? (
                <Link
                  href={`/projects/${equipment.projectId}`}
                  className="text-blue-600 hover:underline"
                >
                  {equipment.projectLabel}
                </Link>
              ) : (
                <span>—</span>
              )}
            </div>
            <div>
              <span className="text-xs text-slate-500">تسک مرتبط: </span>
              {equipment.taskId ? (
                <Link
                  href={`/tasks/${equipment.taskId}`}
                  className="text-blue-600 hover:underline"
                >
                  {equipment.taskTitle}
                </Link>
              ) : (
                <span>—</span>
              )}
            </div>
          </div>

          {equipment.appearanceCondition && (
            <p className="text-sm">
              <span className="text-xs text-slate-500">وضعیت ظاهری: </span>
              {equipment.appearanceCondition}
            </p>
          )}
          </div>

          <div className={!printSections.includes("fault") ? "print:hidden" : ""}>
            <p className="text-xs font-medium text-slate-500 mb-1">شرح خرابی / توضیحات</p>
            <p className="text-sm leading-6 text-slate-700 dark:text-slate-300 whitespace-pre-line">
              {equipment.faultDescription || "موردی ثبت نشده است."}
            </p>
          </div>
        </Card>

        {/* QR Label Card (Printable) */}
        <Card
          className={`p-5 flex flex-col items-center justify-center text-center gap-3 ${
            !printSections.includes("qr") ? "print:hidden" : ""
          }`}
        >
          <div
            className="h-40 w-40 rounded-xl bg-white p-2 border border-slate-200"
            dangerouslySetInnerHTML={{ __html: qrSvg }}
          />
          <div>
            <p className="font-mono text-sm font-bold text-slate-900 dark:text-white">
              {equipment.trackingCode}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">{equipment.name}</p>
            {equipment.serialNumber && (
              <p className="font-mono text-[11px] text-slate-400">
                SN: {equipment.serialNumber}
              </p>
            )}
          </div>
        </Card>
      </div>

      {/* Record Movement Form + Immutable Movement Log */}
      <div className="no-print grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="p-5 space-y-3">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            ثبت گردش، انتقال یا تغییر وضعیت
          </h2>
          <form action={moveAction} className="space-y-3">
            <input type="hidden" name="equipmentId" value={equipment.id} />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium">نوع عملیات *</label>
                <Select name="movementType" defaultValue="تغییر وضعیت">
                  <option value="تغییر وضعیت">تغییر وضعیت</option>
                  <option value="انتقال محل">انتقال محل</option>
                  <option value="تحویل به تعمیرکار">تحویل به تعمیرکار</option>
                  <option value="تحویل به کارفرما">تحویل به کارفرما</option>
                  <option value="مرجوعی">مرجوعی</option>
                </Select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">وضعیت جدید</label>
                <Select name="toStatus" defaultValue={equipment.status}>
                  {Object.entries(EQUIPMENT_STATUS_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.label}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium">محل نگهداری جدید</label>
                <Input
                  name="toLocation"
                  defaultValue={equipment.storageLocation ?? ""}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">تحویل‌گیرنده / مسئول</label>
                <Input name="handoverPerson" placeholder="نام شخص..." />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium">توضیحات</label>
              <Textarea name="notes" placeholder="شرح اقدام انجام‌شده..." />
            </div>

            {moveState.error && (
              <div className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {moveState.error}
              </div>
            )}
            {moveState.success && (
              <div className="rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
                {moveState.success}
              </div>
            )}

            <Button type="submit" disabled={movePending}>
              {movePending ? "در حال ثبت..." : "ثبت گردش تجهیز"}
            </Button>
          </form>
        </Card>

        <FileAttachmentsCard
          entityType="EQUIPMENT"
          entityId={equipment.id}
          attachments={attachments}
        />
      </div>

      {/* EquipmentMovement Log */}
      <Card
        className={`p-5 space-y-3 ${
          !printSections.includes("movements") ? "print:hidden" : ""
        }`}
      >
        <h2 className="text-base font-bold text-slate-900 dark:text-white">
          سوابق گردش و جابه‌جایی تجهیز (ثبت دائمی)
        </h2>
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {movements.map((m) => (
            <li
              key={m.id}
              className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
            >
              <div className="space-y-0.5">
                <p className="font-semibold text-sm text-slate-800 dark:text-slate-200">
                  {m.movementType}
                  {m.toStatus
                    ? ` ← ${EQUIPMENT_STATUS_LABELS[m.toStatus].label}`
                    : ""}
                </p>
                <p className="text-slate-500">
                  {m.toLocation ? `محل: ${m.toLocation}` : ""}
                  {m.handoverPerson ? ` • شخص: ${m.handoverPerson}` : ""}
                  {m.notes ? ` • ${m.notes}` : ""}
                </p>
              </div>
              <span className="shrink-0 text-slate-400">
                {m.createdAtLabel}
              </span>
            </li>
          ))}
        </ul>
      </Card>

      <div className="no-print space-y-2">
        <h2 className="text-base font-bold text-slate-900 dark:text-white">
          تاریخچه فعالیت‌های تجهیز
        </h2>
        <ActivityFeed items={activities} />
      </div>

      <EquipmentFormModal
        open={modalMode !== null}
        editing={modalMode === "edit" ? equipment : undefined}
        duplicating={modalMode === "duplicate" ? equipment : undefined}
        onClose={() => setModalMode(null)}
        projects={projects}
        tasks={tasks}
        categories={categories}
        todayJalali={todayJalali}
      />

      <ExportOptionsModal
        open={printOpen}
        title="انتخاب بخش‌ها برای چاپ تجهیز"
        confirmLabel="چاپ"
        storageKey="print-opts:equipment-detail"
        options={EQUIPMENT_PRINT_OPTIONS}
        allowReorder={false}
        onClose={() => setPrintOpen(false)}
        onConfirm={(selected) => {
          setPrintSections(selected);
          setPrintOpen(false);
          requestAnimationFrame(() =>
            requestAnimationFrame(() => window.print())
          );
        }}
      />
    </div>
  );
}
