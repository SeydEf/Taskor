"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { ChevronDown, History } from "lucide-react";
import { toPersianDigits } from "@/lib/persian";
import { cn } from "@/lib/utils";
import type {
  EntityType,
  EquipmentStatus,
  InvoiceStatus,
  Priority,
  ProjectStatus,
  ScheduleStatus,
} from "@prisma/client";
import { formatJalaliDateTime } from "@/lib/jalali";
import { ENTITY_TYPE_LABELS } from "@/lib/labels";
import { getChangedFields } from "@/modules/activity/diff";
import { useGlobalLookups } from "@/components/layout/GlobalLookupsContext";
import {
  EquipmentFormModal,
  type EditableEquipment,
} from "@/app/(app)/equipment/EquipmentFormModal";
import {
  InvoiceFormModal,
  type EditableInvoice,
} from "@/app/(app)/invoices/InvoiceFormModal";
import {
  ProjectFormModal,
  type EditableProject,
} from "@/app/(app)/projects/ProjectFormModal";
import {
  ScheduleEventModal,
  type EditableScheduleEvent,
} from "@/components/shared/ScheduleEventModal";
import {
  TaskFormModal,
  type EditableTaskData,
} from "@/components/shared/TaskFormModal";
import { Badge, Button, Card } from "@/components/ui/primitives";

export interface ActivityFeedItem {
  id: string;
  entityType: EntityType;
  entityId: string;
  action: string;
  description: string;
  oldData?: unknown;
  newData?: unknown;
  createdAt: Date;
  actor: { fullName: string } | null;
}

const MODAL_ENTITY_TYPES = new Set<EntityType>([
  "PROJECT",
  "TASK",
  "SCHEDULE_EVENT",
  "EQUIPMENT",
  "INVOICE",
]);

export function getEntityHref(
  entityType: EntityType,
  entityId: string,
  action?: string
): string | null {
  if (action === "PURGED") return null;
  switch (entityType) {
    case "PROJECT":
      return `/projects/${entityId}`;
    case "TASK":
      return `/tasks/${entityId}`;
    case "EQUIPMENT":
      return `/equipment/${entityId}`;
    case "INVOICE":
      return `/invoices/${entityId}`;
    case "SCHEDULE_EVENT":
      return "/daily";
    case "EMPLOYEE":
    case "TEAM":
      return "/team";
    default:
      return null;
  }
}

function asRecord(val: unknown): Record<string, unknown> {
  return val && typeof val === "object" && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : {};
}

function str(val: unknown, fallback = ""): string {
  return typeof val === "string" ? val : fallback;
}

function optStr(val: unknown): string | null {
  return typeof val === "string" && val.length > 0 ? val : null;
}

function ensureOption(
  list: { id: string; label: string }[],
  id: string | null | undefined,
  fallbackPrefix: string
) {
  if (!id || list.some((o) => o.id === id)) return list;
  return [...list, { id, label: `${fallbackPrefix} (${id.slice(0, 8)})` }];
}

function toEditableProject(
  entityId: string,
  raw: Record<string, unknown>
): EditableProject {
  return {
    id: str(raw.id, entityId),
    code: str(raw.code),
    name: str(raw.name),
    clientName: str(raw.clientName),
    projectType: optStr(raw.projectType),
    address: optStr(raw.address),
    description: optStr(raw.description),
    startDateJalali: str(raw.startDateJalali),
    expectedEndDateJalali: str(raw.expectedEndDateJalali),
    actualEndDateJalali: str(raw.actualEndDateJalali),
    status: (str(raw.status, "ACTIVE") as ProjectStatus),
    priority: (str(raw.priority, "MEDIUM") as Priority),
  };
}

function toEditableTask(
  entityId: string,
  raw: Record<string, unknown>,
  fallbackProjectId: string,
  fallbackStatusId: string
): EditableTaskData {
  const deadlineJalali =
    str(raw.deadlineJalali) ||
    (typeof raw.deadline === "string" ? "" : "");
  return {
    id: str(raw.id, entityId),
    title: str(raw.title),
    description: optStr(raw.description),
    projectId: str(raw.projectId, fallbackProjectId),
    teamId: optStr(raw.teamId),
    statusId: str(raw.statusId, fallbackStatusId),
    priority: (str(raw.priority, "MEDIUM") as Priority),
    color: optStr(raw.color),
    location: optStr(raw.location),
    startDateJalali: str(raw.startDateJalali),
    deadlineJalali,
    assigneeIds: Array.isArray(raw.assigneeIds)
      ? raw.assigneeIds.map(String)
      : [],
  };
}

function toEditableSchedule(
  entityId: string,
  raw: Record<string, unknown>,
  todayJalali: string
): Partial<EditableScheduleEvent> {
  return {
    id: str(raw.id, entityId),
    title: str(raw.title),
    description: optStr(raw.description),
    projectId: optStr(raw.projectId),
    teamId: optStr(raw.teamId),
    location: optStr(raw.location),
    eventDateJalali: str(raw.eventDateJalali, todayJalali),
    hasTime: Boolean(raw.hasTime),
    startTime: str(raw.startTime, "09:00"),
    endTime: str(raw.endTime, "11:00"),
    status: (str(raw.status, "PLANNED") as ScheduleStatus),
    priority: (str(raw.priority, "MEDIUM") as Priority),
    color: optStr(raw.color),
    assigneeIds: Array.isArray(raw.assigneeIds)
      ? raw.assigneeIds.map(String)
      : [],
  };
}

function toEditableEquipment(
  entityId: string,
  raw: Record<string, unknown>,
  todayJalali: string
): EditableEquipment {
  return {
    id: str(raw.id, entityId),
    trackingCode: str(raw.trackingCode),
    name: str(raw.name),
    category: optStr(raw.category),
    brand: optStr(raw.brand),
    model: optStr(raw.model),
    serialNumber: optStr(raw.serialNumber),
    quantity: typeof raw.quantity === "number" ? raw.quantity : 1,
    appearanceCondition: optStr(raw.appearanceCondition),
    deliveredBy: optStr(raw.deliveredBy),
    receivedBy: optStr(raw.receivedBy),
    receivedAtJalali: str(raw.receivedAtJalali, todayJalali),
    storageLocation: optStr(raw.storageLocation),
    faultDescription: optStr(raw.faultDescription),
    status: (str(raw.status, "REGISTERED") as EquipmentStatus),
    projectId: optStr(raw.projectId),
    taskId: optStr(raw.taskId),
  };
}

function toEditableInvoice(
  entityId: string,
  raw: Record<string, unknown>,
  todayJalali: string
): EditableInvoice {
  return {
    id: str(raw.id, entityId),
    invoiceNumber: str(raw.invoiceNumber),
    vendor: str(raw.vendor),
    deliveredBy: optStr(raw.deliveredBy),
    issuedAtJalali: str(raw.issuedAtJalali),
    receivedAtJalali: str(raw.receivedAtJalali, todayJalali),
    amount:
      raw.amount !== null && raw.amount !== undefined
        ? String(raw.amount)
        : "",
    currency: str(raw.currency, "TOMAN"),
    category: optStr(raw.category),
    description: optStr(raw.description),
    managerNotes: optStr(raw.managerNotes),
    handedToCommerceAtJalali: str(raw.handedToCommerceAtJalali),
    commerceReceiver: optStr(raw.commerceReceiver),
    handedToAccountingAtJalali: str(raw.handedToAccountingAtJalali),
    accountingReceiver: optStr(raw.accountingReceiver),
    status: (str(raw.status, "INITIAL") as InvoiceStatus),
    projectId: optStr(raw.projectId),
  };
}

export function ActivityFeed({
  items,
  emptyMessage = "هنوز رویدادی ثبت نشده است.",
  collapsible = false,
  defaultOpen = false,
  title = "تاریخچه فعالیت‌ها",
  headerAction,
}: {
  items: ActivityFeedItem[];
  emptyMessage?: string;
  collapsible?: boolean;
  defaultOpen?: boolean;
  title?: string;
  headerAction?: ReactNode;
}) {
  const lookups = useGlobalLookups();
  const [inspecting, setInspecting] = useState<ActivityFeedItem | null>(null);
  const [open, setOpen] = useState(!collapsible || defaultOpen);

  const inspectingChanges = inspecting
    ? getChangedFields(
        inspecting.entityType,
        inspecting.oldData,
        inspecting.newData,
        lookups
      )
    : [];

  const readOnlyHeader = inspecting ? (
    <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs space-y-2 dark:border-amber-900/60 dark:bg-amber-950/30">
      <div className="flex flex-wrap items-center justify-between gap-2 text-amber-900 dark:text-amber-200">
        <span className="font-bold">
          تغییرات ثبت‌شده در این رویداد ({formatJalaliDateTime(inspecting.createdAt)})
        </span>
        <span>{inspecting.actor?.fullName ?? "سیستم"}</span>
      </div>
      {inspectingChanges.length > 0 ? (
        <ul className="space-y-1 text-slate-700 dark:text-slate-200">
          {inspectingChanges.map((change) => (
            <li
              key={change.key}
              className="flex flex-wrap items-center gap-1.5"
            >
              <span className="font-semibold">{change.label}:</span>
              <span className="rounded bg-rose-100/80 px-1.5 py-0.5 text-rose-800 dark:bg-rose-950/60 dark:text-rose-200">
                {change.oldValueLabel}
              </span>
              <span className="text-slate-400">←</span>
              <span className="rounded bg-emerald-100/80 px-1.5 py-0.5 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200">
                {change.newValueLabel}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-slate-600 dark:text-slate-300">
          تغییری در فیلدها ثبت نشده یا داده قدیمی به‌صورت خلاصه ذخیره شده است.
        </p>
      )}
    </div>
  ) : null;

  const rawOld = inspecting ? asRecord(inspecting.oldData) : {};
  const fallbackProjects = ensureOption(
    lookups.projects,
    optStr(rawOld.projectId),
    "پروژه"
  );
  const fallbackTasks = ensureOption(
    lookups.tasks ?? [],
    optStr(rawOld.taskId),
    "تسک"
  );

  return (
    <>
      <Card className={cn(collapsible ? "overflow-hidden" : "p-5")}>
        {collapsible && (
          <div className="flex items-center justify-between gap-2 px-4 py-3.5 sm:px-5">
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              className="flex min-w-0 flex-1 items-center justify-between gap-2 text-right cursor-pointer"
            >
              <span className="flex min-w-0 items-center gap-2">
                <History className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" />
                <span className="truncate text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  {title}
                </span>
                <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300 tabular-nums">
                  {toPersianDigits(items.length)}
                </span>
              </span>
              <ChevronDown
                className={cn(
                  "h-4 w-4 shrink-0 text-slate-400 transition-transform duration-150",
                  open && "rotate-180"
                )}
              />
            </button>
            {headerAction && (
              <div className="shrink-0">{headerAction}</div>
            )}
          </div>
        )}

        {(!collapsible || open) && (
          <div
            className={cn(
              collapsible &&
                "border-t border-slate-100 px-4 py-3 dark:border-slate-800 sm:px-5"
            )}
          >
            {items.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
                {emptyMessage}
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {items.map((item) => {
              const href = getEntityHref(
                item.entityType,
                item.entityId,
                item.action
              );
              const changes = getChangedFields(
                item.entityType,
                item.oldData,
                item.newData,
                lookups
              );
              const hasPreviousSnapshot = Boolean(
                item.oldData &&
                  typeof item.oldData === "object" &&
                  !Array.isArray(item.oldData) &&
                  MODAL_ENTITY_TYPES.has(item.entityType)
              );

              return (
                <li
                  key={item.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-slate-800 dark:text-slate-200">
                        {item.description}
                      </p>
                      {href && (
                        <Link
                          href={href}
                          className="text-xs text-blue-600 hover:underline dark:text-blue-400"
                        >
                          مشاهده
                        </Link>
                      )}
                      {hasPreviousSnapshot && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setInspecting(item)}
                          className="h-6 px-2 text-xs text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                        >
                          <History className="h-3.5 w-3.5" />
                          <span>نسخه قبلی</span>
                        </Button>
                      )}
                    </div>

                    {changes.length > 0 && (
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        <span className="font-medium text-slate-500 dark:text-slate-400">
                          تغییر در:{" "}
                        </span>
                        {changes.map((c) => c.label).join("، ")}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <Badge className="text-[11px]">
                        {ENTITY_TYPE_LABELS[item.entityType]}
                      </Badge>
                      <span>{item.actor?.fullName ?? "سیستم"}</span>
                      <span>•</span>
                      <span dir="ltr">{item.action}</span>
                    </div>
                  </div>
                  <span className="shrink-0 text-xs text-slate-400">
                    {formatJalaliDateTime(item.createdAt)}
                  </span>
                </li>
              );
            })}
              </ul>
            )}
          </div>
        )}
      </Card>

      {inspecting?.entityType === "PROJECT" && (
        <ProjectFormModal
          key={`ro-proj-${inspecting.id}`}
          open
          readOnly
          readOnlyHeader={readOnlyHeader}
          editing={toEditableProject(inspecting.entityId, rawOld)}
          onClose={() => setInspecting(null)}
        />
      )}

      {inspecting?.entityType === "TASK" && (
        <TaskFormModal
          key={`ro-task-${inspecting.id}`}
          open
          readOnly
          readOnlyHeader={readOnlyHeader}
          projects={fallbackProjects}
          employees={lookups.employees}
          teams={lookups.teams}
          statuses={lookups.statuses}
          editing={toEditableTask(
            inspecting.entityId,
            rawOld,
            fallbackProjects[0]?.id ?? "",
            lookups.statuses?.[0]?.id ?? ""
          )}
          onClose={() => setInspecting(null)}
        />
      )}

      {inspecting?.entityType === "SCHEDULE_EVENT" && (
        <ScheduleEventModal
          key={`ro-sch-${inspecting.id}`}
          open
          readOnly
          readOnlyHeader={readOnlyHeader}
          projects={fallbackProjects}
          employees={lookups.employees}
          teams={lookups.teams}
          statuses={lookups.statuses}
          defaultDateJalali={lookups.todayJalali}
          initial={toEditableSchedule(
            inspecting.entityId,
            rawOld,
            lookups.todayJalali
          )}
          onClose={() => setInspecting(null)}
        />
      )}

      {inspecting?.entityType === "EQUIPMENT" && (
        <EquipmentFormModal
          key={`ro-eq-${inspecting.id}`}
          open
          readOnly
          readOnlyHeader={readOnlyHeader}
          projects={fallbackProjects}
          tasks={fallbackTasks}
          categories={[]}
          todayJalali={lookups.todayJalali}
          editing={toEditableEquipment(
            inspecting.entityId,
            rawOld,
            lookups.todayJalali
          )}
          onClose={() => setInspecting(null)}
        />
      )}

      {inspecting?.entityType === "INVOICE" && (
        <InvoiceFormModal
          key={`ro-inv-${inspecting.id}`}
          open
          readOnly
          readOnlyHeader={readOnlyHeader}
          projects={fallbackProjects}
          todayJalali={lookups.todayJalali}
          editing={toEditableInvoice(
            inspecting.entityId,
            rawOld,
            lookups.todayJalali
          )}
          onClose={() => setInspecting(null)}
        />
      )}
    </>
  );
}
