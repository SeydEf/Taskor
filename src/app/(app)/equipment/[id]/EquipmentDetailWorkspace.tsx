"use client";

import Link from "next/link";
import { useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  Check,
  Copy,
  Edit2,
  FolderKanban,
  MoreHorizontal,
  Printer,
  QrCode,
  Trash2,
} from "lucide-react";
import { EQUIPMENT_STATUS_LABELS } from "@/lib/labels";
import { toPersianDigits } from "@/lib/persian";
import { cn } from "@/lib/utils";
import { archiveEquipmentAction } from "@/modules/equipment/actions";
import {
  ActivityFeed,
  type ActivityFeedItem,
} from "@/components/shared/ActivityFeed";
import { ExportOptionsModal } from "@/components/shared/ExportOptionsModal";
import {
  FileAttachmentsCard,
  type AttachmentRow,
} from "@/components/shared/FileAttachmentsCard";
import { SmartBackButton } from "@/components/shared/SmartBackButton";
import type { LookupOption } from "@/components/shared/TaskFormModal";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { ResponsiveSheet } from "@/components/ui/ResponsiveSheet";
import {
  EquipmentFormModal,
  type EditableEquipment,
} from "../EquipmentFormModal";
import {
  QuickMovementFormBody,
  QuickMovementSheet,
} from "../QuickMovementSheet";
import { QuickQrSheet, printEquipmentLabel } from "../QuickQrSheet";

interface MovementRow {
  id: string;
  movementType: string;
  fromStatus: keyof typeof EQUIPMENT_STATUS_LABELS | null;
  toStatus: keyof typeof EQUIPMENT_STATUS_LABELS | null;
  fromLocation: string | null;
  toLocation: string | null;
  deliveredBy: string | null;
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

const EQUIPMENT_PRINT_OPTIONS = [
  {
    key: "basic",
    label: "مشخصات فنی، ورود و محل نگهداری",
    defaultSelected: true,
  },
  { key: "fault", label: "شرح خرابی / توضیحات", defaultSelected: true },
  { key: "qr", label: "کد QR و برچسب رهگیری", defaultSelected: true },
  {
    key: "movements",
    label: "سوابق گردش و جابه‌جایی تجهیز",
    defaultSelected: true,
  },
];

function MovementTimeline({ movements }: { movements: MovementRow[] }) {
  if (movements.length === 0) {
    return (
      <p className="text-xs text-slate-500 py-2">
        هنوز گردشی برای این تجهیز ثبت نشده است.
      </p>
    );
  }

  return (
    <ol className="relative space-y-4 border-s-2 border-slate-200 ps-4 dark:border-slate-800">
      {movements.map((m, idx) => (
        <li key={m.id} className="relative">
          <span
            className={cn(
              "absolute -start-[21px] top-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-white dark:ring-slate-900",
              idx === 0
                ? "bg-blue-600 dark:bg-blue-400"
                : "bg-slate-300 dark:bg-slate-700"
            )}
          />
          <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  {m.movementType}
                </span>
                {m.toStatus && (
                  <Badge
                    className={cn(
                      "text-[11px]",
                      EQUIPMENT_STATUS_LABELS[m.toStatus].className
                    )}
                  >
                    {EQUIPMENT_STATUS_LABELS[m.toStatus].label}
                  </Badge>
                )}
              </div>
              <span className="text-[11px] text-slate-400">
                {m.createdAtLabel}
              </span>
            </div>

            {(m.toLocation || m.deliveredBy || m.handoverPerson || m.notes) && (
              <div className="mt-1.5 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                {(m.toLocation || m.deliveredBy || m.handoverPerson) && (
                  <p className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {m.toLocation && (
                      <span>
                        محل:{" "}
                        {m.fromLocation && m.fromLocation !== m.toLocation
                          ? `${m.fromLocation} ← ${m.toLocation}`
                          : m.toLocation}
                      </span>
                    )}
                    {m.deliveredBy && (
                      <span>تحویل‌دهنده: {m.deliveredBy}</span>
                    )}
                    {m.handoverPerson && (
                      <span>تحویل‌گیرنده: {m.handoverPerson}</span>
                    )}
                  </p>
                )}
                {m.notes && (
                  <p className="leading-5 text-slate-700 dark:text-slate-200 whitespace-pre-line">
                    {m.notes}
                  </p>
                )}
              </div>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}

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
  const [mobileTab, setMobileTab] = useState<"specs" | "movements" | "activity">(
    "specs"
  );
  const [quickMoveOpen, setQuickMoveOpen] = useState(false);
  const [quickQrOpen, setQuickQrOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [printOpen, setPrintOpen] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [printSections, setPrintSections] = useState<string[]>([
    "basic",
    "fault",
    "qr",
    "movements",
  ]);

  const st = EQUIPMENT_STATUS_LABELS[equipment.status];
  const technicalSubtitle = [
    equipment.brand,
    equipment.model,
    equipment.serialNumber ? `SN: ${equipment.serialNumber}` : null,
  ]
    .filter(Boolean)
    .join(" • ");

  const qrEquipment = {
    id: equipment.id,
    name: equipment.name,
    trackingCode: equipment.trackingCode,
    brand: equipment.brand,
    model: equipment.model,
    serialNumber: equipment.serialNumber,
    storageLocation: equipment.storageLocation,
    status: equipment.status,
    qrSvg,
  };

  async function handleCopyCode() {
    try {
      await navigator.clipboard.writeText(equipment.trackingCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1600);
    } catch {
      // Clipboard may be unavailable
    }
  }

  async function handleConfirmDelete() {
    setDeleting(true);
    try {
      await archiveEquipmentAction(equipment.id, true);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-4 lg:space-y-5">
      {/* Header */}
      <div className="no-print flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="space-y-1.5 min-w-0">
          <SmartBackButton
            fallbackHref="/equipment"
            fallbackLabel="بازگشت به فهرست تجهیزات"
          />
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
              {equipment.name}
            </h1>
            <button
              type="button"
              onClick={handleCopyCode}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200"
              dir="ltr"
              title="کپی کد رهگیری"
            >
              <span>{equipment.trackingCode}</span>
              {copiedCode ? (
                <Check className="h-3 w-3 text-emerald-600" />
              ) : (
                <Copy className="h-3 w-3 text-slate-400" />
              )}
            </button>
            <Badge className={st.className}>{st.label}</Badge>
          </div>
          <p className="text-xs text-slate-500">
            {technicalSubtitle || "مشخصات فنی تکمیلی ثبت نشده"}
          </p>
        </div>

        {/* Desktop Header Actions */}
        <div className="hidden lg:flex flex-wrap items-center gap-2 shrink-0">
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
          <Button
            type="button"
            variant="outline"
            className="text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
            onClick={() => setDeleteOpen(true)}
          >
            <Trash2 className="h-4 w-4" />
            <span>حذف</span>
          </Button>
        </div>

        {/* Mobile Quick Action Bar */}
        <div className="flex items-center gap-2 lg:hidden">
          <Button
            type="button"
            className="h-11 flex-1"
            onClick={() => setQuickMoveOpen(true)}
          >
            <ArrowLeftRight className="h-4 w-4" />
            <span>ثبت گردش / وضعیت</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-11 w-11 shrink-0"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="عملیات بیشتر"
          >
            <MoreHorizontal className="h-5 w-5" />
          </Button>
        </div>
      </div>

      {/* Mobile Segmented Tabs */}
      <div className="no-print lg:hidden grid grid-cols-3 gap-1 rounded-2xl bg-slate-100 p-1 dark:bg-slate-800/80">
        {[
          { key: "specs" as const, label: "مشخصات و خرابی" },
          {
            key: "movements" as const,
            label: `گردش (${toPersianDigits(movements.length)})`,
          },
          {
            key: "activity" as const,
            label: `پیوست (${toPersianDigits(attachments.length)})`,
          },
        ].map((tab) => {
          const active = mobileTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setMobileTab(tab.key)}
              className={cn(
                "min-h-10 rounded-xl px-2 py-1.5 text-xs font-semibold transition-all",
                active
                  ? "bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white"
                  : "text-slate-500 hover:text-slate-700 dark:text-slate-400"
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Mobile Tabbed Content */}
      <div className="no-print lg:hidden space-y-4">
        {mobileTab === "specs" && (
          <div className="space-y-3">
            <Card className="p-4 space-y-4">
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
                  <p className="text-slate-500">تاریخ ورود</p>
                  <p className="mt-1 font-semibold text-sm">
                    {equipment.receivedAtLabel}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
                  <p className="text-slate-500">تعداد</p>
                  <p className="mt-1 font-semibold text-sm">
                    {toPersianDigits(equipment.quantity)}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
                  <p className="text-slate-500">محل نگهداری</p>
                  <p className="mt-1 font-semibold text-sm">
                    {equipment.storageLocation || "—"}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
                  <p className="text-slate-500">تحویل‌دهنده</p>
                  <p className="mt-1 font-semibold text-sm">
                    {equipment.deliveredBy || "—"}
                  </p>
                </div>
              </div>

              {(equipment.category ||
                equipment.receivedBy ||
                equipment.appearanceCondition) && (
                <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300 border-t border-slate-100 pt-3 dark:border-slate-800">
                  {equipment.category && (
                    <p>
                      <span className="text-slate-400">دسته‌بندی: </span>
                      {equipment.category}
                    </p>
                  )}
                  {equipment.receivedBy && (
                    <p>
                      <span className="text-slate-400">دریافت‌کننده: </span>
                      {equipment.receivedBy}
                    </p>
                  )}
                  {equipment.appearanceCondition && (
                    <p>
                      <span className="text-slate-400">وضعیت ظاهری: </span>
                      {equipment.appearanceCondition}
                    </p>
                  )}
                </div>
              )}

              {(equipment.projectId || equipment.taskId) && (
                <div className="flex flex-col gap-2 text-xs border-t border-slate-100 pt-3 dark:border-slate-800">
                  {equipment.projectId && (
                    <Link
                      href={`/projects/${equipment.projectId}`}
                      className="inline-flex items-center gap-1.5 text-blue-600 hover:underline dark:text-blue-400"
                    >
                      <FolderKanban className="h-3.5 w-3.5" />
                      <span>پروژه: {equipment.projectLabel}</span>
                    </Link>
                  )}
                  {equipment.taskId && (
                    <Link
                      href={`/tasks/${equipment.taskId}`}
                      className="inline-flex items-center gap-1.5 text-blue-600 hover:underline dark:text-blue-400"
                    >
                      <span>تسک مرتبط: {equipment.taskTitle}</span>
                    </Link>
                  )}
                </div>
              )}

              <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
                <p className="text-xs font-semibold text-slate-500 mb-1">
                  شرح خرابی / توضیحات
                </p>
                <p className="text-sm leading-6 text-slate-700 dark:text-slate-300 whitespace-pre-line">
                  {equipment.faultDescription || "موردی ثبت نشده است."}
                </p>
              </div>
            </Card>

            <Card className="p-4 flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1 space-y-1.5 text-right">
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  برچسب QR و چاپ
                </p>
                <div>
                  <span
                    className="inline-block rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                    dir="ltr"
                  >
                    {equipment.trackingCode}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => printEquipmentLabel(qrEquipment)}
                  >
                    <Printer className="h-3.5 w-3.5" />
                    <span>چاپ برچسب</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setQuickQrOpen(true)}
                  >
                    بزرگ‌نمایی
                  </Button>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setQuickQrOpen(true)}
                className="h-24 w-24 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5 [&>svg]:block [&>svg]:h-full [&>svg]:w-full"
                dangerouslySetInnerHTML={{ __html: qrSvg }}
              />
            </Card>
          </div>
        )}

        {mobileTab === "movements" && (
          <div className="space-y-4">
            <Card className="p-4 space-y-3">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                ثبت گردش یا تغییر وضعیت جدید
              </h2>
              <QuickMovementFormBody equipment={equipment} />
            </Card>

            <Card className="p-4 space-y-3">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                تایم‌لاین سوابق گردش (ثبت دائمی)
              </h2>
              <MovementTimeline movements={movements} />
            </Card>
          </div>
        )}

        {mobileTab === "activity" && (
          <div className="space-y-4">
            <FileAttachmentsCard
              entityType="EQUIPMENT"
              entityId={equipment.id}
              attachments={attachments}
            />
            <ActivityFeed
              items={activities}
              collapsible
              title="تاریخچه فعالیت‌های تجهیز"
            />
          </div>
        )}
      </div>

      {/* Desktop Two-Panel Layout */}
      <div className="no-print hidden lg:grid lg:grid-cols-12 gap-5 items-start">
        {/* Main Column */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-5">
          <Card className="p-5 space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
                <p className="text-slate-500">تاریخ ورود</p>
                <p className="mt-1 font-semibold text-sm">
                  {equipment.receivedAtLabel}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
                <p className="text-slate-500">تعداد</p>
                <p className="mt-1 font-semibold text-sm">
                  {toPersianDigits(equipment.quantity)}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
                <p className="text-slate-500">تحویل‌دهنده</p>
                <p className="mt-1 font-semibold text-sm">
                  {equipment.deliveredBy || "—"}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
                <p className="text-slate-500">محل نگهداری</p>
                <p className="mt-1 font-semibold text-sm">
                  {equipment.storageLocation || "—"}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div>
                <span className="text-xs text-slate-500">پروژه مرتبط: </span>
                {equipment.projectId ? (
                  <Link
                    href={`/projects/${equipment.projectId}`}
                    className="text-blue-600 hover:underline dark:text-blue-400"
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
                    className="text-blue-600 hover:underline dark:text-blue-400"
                  >
                    {equipment.taskTitle}
                  </Link>
                ) : (
                  <span>—</span>
                )}
              </div>
            </div>

            {(equipment.category ||
              equipment.receivedBy ||
              equipment.appearanceCondition) && (
              <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
                {equipment.category && (
                  <p>
                    <span className="text-xs text-slate-500">دسته‌بندی: </span>
                    {equipment.category}
                  </p>
                )}
                {equipment.receivedBy && (
                  <p>
                    <span className="text-xs text-slate-500">
                      دریافت‌کننده:{" "}
                    </span>
                    {equipment.receivedBy}
                  </p>
                )}
                {equipment.appearanceCondition && (
                  <p>
                    <span className="text-xs text-slate-500">وضعیت ظاهری: </span>
                    {equipment.appearanceCondition}
                  </p>
                )}
              </div>
            )}

            <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
              <p className="text-xs font-medium text-slate-500 mb-1">
                شرح خرابی / توضیحات
              </p>
              <p className="text-sm leading-6 text-slate-700 dark:text-slate-300 whitespace-pre-line">
                {equipment.faultDescription || "موردی ثبت نشده است."}
              </p>
            </div>
          </Card>

          <Card className="p-5 space-y-3">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              سوابق گردش و جابه‌جایی تجهیز (ثبت دائمی)
            </h2>
            <MovementTimeline movements={movements} />
          </Card>

          <ActivityFeed
            items={activities}
            collapsible
            title="تاریخچه فعالیت‌های تجهیز"
          />
        </div>

        {/* Sticky Sidebar */}
        <div className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-20 space-y-4">
          <Card className="p-5 flex flex-col items-center text-center gap-3">
            <div
              className="h-36 w-36 overflow-hidden rounded-xl bg-white p-2 border border-slate-200 [&>svg]:block [&>svg]:h-full [&>svg]:w-full"
              dangerouslySetInnerHTML={{ __html: qrSvg }}
            />
            <div>
              <p
                className="font-mono text-sm font-bold text-slate-900 dark:text-white"
                dir="ltr"
              >
                {equipment.trackingCode}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">{equipment.name}</p>
              {equipment.serialNumber && (
                <p className="font-mono text-[11px] text-slate-400" dir="ltr">
                  SN: {equipment.serialNumber}
                </p>
              )}
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-full"
              onClick={() => printEquipmentLabel(qrEquipment)}
            >
              <Printer className="h-3.5 w-3.5" />
              <span>چاپ فوری برچسب QR</span>
            </Button>
          </Card>

          <Card className="p-5 space-y-3">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              ثبت گردش، انتقال یا تغییر وضعیت
            </h2>
            <QuickMovementFormBody equipment={equipment} />
          </Card>

          <FileAttachmentsCard
            entityType="EQUIPMENT"
            entityId={equipment.id}
            attachments={attachments}
          />
        </div>
      </div>

      {/* Print Layout (respects ExportOptionsModal printSections) */}
      <div className="hidden print:block space-y-4">
        <div className="border-b pb-3">
          <h1 className="text-xl font-bold">{equipment.name}</h1>
          <p className="text-xs text-slate-600 mt-1">
            کد رهگیری: {equipment.trackingCode} • وضعیت: {st.label}
            {technicalSubtitle ? ` • ${technicalSubtitle}` : ""}
          </p>
        </div>

        {(printSections.includes("basic") || printSections.includes("qr")) && (
          <div className="grid grid-cols-3 gap-4 items-start">
            {printSections.includes("basic") && (
              <div className="col-span-2 space-y-2 text-xs border rounded-xl p-4">
                <p>تاریخ ورود: {equipment.receivedAtLabel}</p>
                <p>تعداد: {toPersianDigits(equipment.quantity)}</p>
                <p>تحویل‌دهنده: {equipment.deliveredBy || "—"}</p>
                <p>دریافت‌کننده: {equipment.receivedBy || "—"}</p>
                <p>محل نگهداری: {equipment.storageLocation || "—"}</p>
                {equipment.projectLabel && (
                  <p>پروژه مرتبط: {equipment.projectLabel}</p>
                )}
                {equipment.appearanceCondition && (
                  <p>وضعیت ظاهری: {equipment.appearanceCondition}</p>
                )}
              </div>
            )}
            {printSections.includes("qr") && (
              <div className="border rounded-xl p-3 flex flex-col items-center text-center">
                <div
                  className="h-32 w-32 overflow-hidden [&>svg]:block [&>svg]:h-full [&>svg]:w-full"
                  dangerouslySetInnerHTML={{ __html: qrSvg }}
                />
                <p className="font-mono text-xs font-bold mt-1" dir="ltr">
                  {equipment.trackingCode}
                </p>
              </div>
            )}
          </div>
        )}

        {printSections.includes("fault") && (
          <div className="border rounded-xl p-4 text-xs">
            <p className="font-bold mb-1">شرح خرابی / توضیحات</p>
            <p className="whitespace-pre-line">
              {equipment.faultDescription || "موردی ثبت نشده است."}
            </p>
          </div>
        )}

        {printSections.includes("movements") && (
          <div className="border rounded-xl p-4 text-xs space-y-2">
            <p className="font-bold">سوابق گردش و جابه‌جایی تجهیز</p>
            {movements.map((m) => (
              <div
                key={m.id}
                className="flex justify-between border-t pt-1.5 gap-2"
              >
                <span>
                  {m.movementType}
                  {m.toStatus
                    ? ` ← ${EQUIPMENT_STATUS_LABELS[m.toStatus].label}`
                    : ""}
                  {m.toLocation ? ` • محل: ${m.toLocation}` : ""}
                  {m.deliveredBy ? ` • تحویل‌دهنده: ${m.deliveredBy}` : ""}
                  {m.handoverPerson ? ` • تحویل‌گیرنده: ${m.handoverPerson}` : ""}
                  {m.notes ? ` • ${m.notes}` : ""}
                </span>
                <span>{m.createdAtLabel}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Mobile More Actions Sheet */}
      <ResponsiveSheet
        open={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        title="عملیات تجهیز"
        subtitle={equipment.name}
        maxWidthClass="sm:max-w-sm"
      >
        <div className="space-y-1.5">
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              setModalMode("edit");
            }}
            className="flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-slate-800 hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800"
          >
            <Edit2 className="h-4 w-4 text-slate-500" />
            <span>ویرایش اطلاعات تجهیز</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              setModalMode("duplicate");
            }}
            className="flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-slate-800 hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800"
          >
            <Copy className="h-4 w-4 text-slate-500" />
            <span>داپلیکیت و ثبت مشابه</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              printEquipmentLabel(qrEquipment);
            }}
            className="flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-slate-800 hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800"
          >
            <QrCode className="h-4 w-4 text-slate-500" />
            <span>چاپ فوری برچسب QR</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              setPrintOpen(true);
            }}
            className="flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-slate-800 hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800"
          >
            <Printer className="h-4 w-4 text-slate-500" />
            <span>چاپ فرم کامل تجهیز</span>
          </button>

          <div className="pt-1 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setDeleteOpen(true);
              }}
              className="flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
            >
              <Trash2 className="h-4 w-4" />
              <span>حذف تجهیز</span>
            </button>
          </div>
        </div>
      </ResponsiveSheet>

      {/* Delete Confirmation Sheet */}
      <ResponsiveSheet
        open={deleteOpen}
        onClose={() => !deleting && setDeleteOpen(false)}
        title={
          <span className="inline-flex items-center gap-2 text-rose-600 dark:text-rose-400">
            <AlertTriangle className="h-4 w-4" />
            <span>حذف تجهیز</span>
          </span>
        }
        maxWidthClass="sm:max-w-sm"
        footer={
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              className="h-11 flex-1"
              disabled={deleting}
              onClick={() => setDeleteOpen(false)}
            >
              انصراف
            </Button>
            <Button
              type="button"
              variant="danger"
              className="h-11 flex-1"
              disabled={deleting}
              onClick={handleConfirmDelete}
            >
              {deleting ? "در حال حذف..." : "حذف شود"}
            </Button>
          </div>
        }
      >
        <p className="text-sm leading-6 text-slate-600 dark:text-slate-300">
          آیا از حذف تجهیز «{equipment.name}» ({equipment.trackingCode}) مطمئن
          هستید؟
        </p>
      </ResponsiveSheet>

      {/* Quick Movement Sheet (Mobile) */}
      <QuickMovementSheet
        equipment={quickMoveOpen ? equipment : null}
        onClose={() => setQuickMoveOpen(false)}
      />

      {/* Quick QR Sheet */}
      <QuickQrSheet
        equipment={quickQrOpen ? qrEquipment : null}
        onClose={() => setQuickQrOpen(false)}
      />

      {/* Edit / Duplicate Form Sheet */}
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

      {/* Print Options Modal */}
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
