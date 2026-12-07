"use client";

import Link from "next/link";
import { useState } from "react";
import type { Priority, ScheduleStatus } from "@prisma/client";
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  Clock,
  Edit2,
  MapPin,
  Trash2,
} from "lucide-react";
import { PRIORITY_LABELS, SCHEDULE_STATUS_LABELS } from "@/lib/labels";
import { toPersianDigits } from "@/lib/persian";
import {
  archiveScheduleEventAction,
  updateScheduleStatusAction,
} from "@/modules/schedule/actions";
import { Badge, Button, Card } from "@/components/ui/primitives";
import {
  ActivityFeed,
  type ActivityFeedItem,
} from "@/components/shared/ActivityFeed";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { ConvertEntityModal } from "@/components/shared/ConvertEntityModal";
import { SmartBackButton } from "@/components/shared/SmartBackButton";
import {
  FileAttachmentsCard,
  type AttachmentRow,
} from "@/components/shared/FileAttachmentsCard";
import {
  ScheduleEventModal,
  type EditableScheduleEvent,
} from "@/components/shared/ScheduleEventModal";
import type {
  LookupOption,
  TaskStatusOption,
} from "@/components/shared/TaskFormModal";

interface ScheduleDetailWorkspaceProps {
  event: EditableScheduleEvent & {
    id: string;
    projectName: string | null;
    projectCode: string | null;
    teamName: string | null;
    eventDateLabel: string;
    overrideConflictNote: string | null;
    createdAtLabel: string;
    priority: Priority;
    color: string | null;
    assignees: { id: string; name: string; jobTitle: string | null }[];
  };
  conflicts: {
    employeeName: string;
    conflictingTitle: string;
    timeRange: string;
  }[];
  attachments: AttachmentRow[];
  activities: ActivityFeedItem[];
  projects: LookupOption[];
  employees: LookupOption[];
  teams: LookupOption[];
  statuses: TaskStatusOption[];
}

export function ScheduleDetailWorkspace({
  event,
  conflicts,
  attachments,
  activities,
  projects,
  employees,
  teams,
  statuses,
}: ScheduleDetailWorkspaceProps) {
  const [editOpen, setEditOpen] = useState(false);
  const [convertOpen, setConvertOpen] = useState(false);

  const st = SCHEDULE_STATUS_LABELS[event.status];
  const pr = PRIORITY_LABELS[event.priority];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <SmartBackButton
            fallbackHref={`/daily?date=${event.eventDateJalali}`}
            fallbackLabel="بازگشت به برنامه روزانه"
          />

          <div className="flex flex-wrap items-center gap-2">
            {event.color && (
              <span
                className="h-3.5 w-3.5 rounded-full shrink-0"
                style={{ backgroundColor: event.color }}
              />
            )}
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              {event.title}
            </h1>
            <Badge className={st.className}>{st.label}</Badge>
            <Badge className={pr.className}>{pr.label}</Badge>
            {conflicts.length > 0 && (
              <Badge className="bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300 gap-1">
                <AlertTriangle className="h-3 w-3" />
                <span>تداخل زمانی</span>
              </Badge>
            )}
          </div>

          <p className="text-sm text-slate-500 dark:text-slate-400">
            {event.projectId && event.projectName ? (
              <>
                پروژه:{" "}
                <Link
                  href={`/projects/${event.projectId}`}
                  className="text-blue-600 hover:underline dark:text-blue-400"
                >
                  {event.projectName} ({event.projectCode})
                </Link>
              </>
            ) : (
              "برنامه مستقل (بدون پروژه)"
            )}
            {event.teamName ? ` • تیم ${event.teamName}` : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {event.status !== "COMPLETED" && (
            <Button
              type="button"
              onClick={() => updateScheduleStatusAction(event.id, "COMPLETED")}
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>تکمیل برنامه</span>
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            onClick={() => setConvertOpen(true)}
          >
            <ArrowLeftRight className="h-4 w-4" />
            <span>تبدیل به تسک</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => setEditOpen(true)}
          >
            <Edit2 className="h-4 w-4" />
            <span>ویرایش</span>
          </Button>
          <ConfirmDialog
            triggerLabel="حذف"
            triggerIcon={<Trash2 className="h-4 w-4 text-rose-500" />}
            triggerVariant="outline"
            triggerSize="md"
            title="حذف برنامه اجرایی"
            description={`آیا از حذف برنامه «${event.title}» مطمئن هستید؟ (به سطل زباله منتقل می‌شود)`}
            confirmLabel="حذف شود"
            onConfirm={() => archiveScheduleEventAction(event.id, true)}
          />
        </div>
      </div>

      {conflicts.length > 0 && (
        <div className="rounded-2xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-rose-800 space-y-1 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-200">
          <div className="flex items-center gap-2 font-bold">
            <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />
            <span>این برنامه با برنامه‌های زیر تداخل زمانی دارد:</span>
          </div>
          <ul className="list-disc ps-5 space-y-0.5">
            {conflicts.map((c, i) => (
              <li key={i}>
                {c.employeeName} — «{c.conflictingTitle}» ({c.timeRange})
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="p-5 lg:col-span-2 space-y-4">
          <div
            className={`grid grid-cols-2 ${
              event.hasTime ? "sm:grid-cols-4" : "sm:grid-cols-3"
            } gap-3 text-sm`}
          >
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
              <p className="text-xs text-slate-500">تاریخ ثبت</p>
              <p className="mt-1 font-medium">{event.createdAtLabel}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
              <p className="text-xs text-slate-500">تاریخ اجرا</p>
              <p className="mt-1 font-medium">{event.eventDateLabel}</p>
            </div>
            {event.hasTime && (
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
                <p className="text-xs text-slate-500">ساعت اجرا</p>
                <p className="mt-1 font-medium inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5 text-slate-400" />
                  {`${toPersianDigits(event.startTime)} تا ${toPersianDigits(event.endTime)}`}
                </p>
              </div>
            )}
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
              <p className="text-xs text-slate-500">وضعیت</p>
              <p className="mt-1 font-medium">{st.label}</p>
            </div>
          </div>

          {event.overrideConflictNote && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
              توضیح عبور از تداخل: {event.overrideConflictNote}
            </div>
          )}

          {event.location && (
            <p className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
              <MapPin className="h-4 w-4 text-slate-400" />
              <span>{event.location}</span>
            </p>
          )}

          <div>
            <p className="text-xs font-medium text-slate-500 mb-1.5">
              افراد اعزامی / مسئول
            </p>
            {event.assignees.length === 0 ? (
              <p className="text-sm text-slate-400">نیرویی تعیین نشده است.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {event.assignees.map((a) => (
                  <Badge key={a.id}>
                    {a.name}
                    {a.jobTitle ? ` (${a.jobTitle})` : ""}
                  </Badge>
                ))}
              </div>
            )}
          </div>

          <div>
            <p className="text-xs font-medium text-slate-500 mb-1">توضیحات</p>
            <p className="text-sm leading-6 text-slate-700 dark:text-slate-300 whitespace-pre-line">
              {event.description || "توضیحی ثبت نشده است."}
            </p>
          </div>
        </Card>

        <FileAttachmentsCard
          entityType="SCHEDULE_EVENT"
          entityId={event.id}
          attachments={attachments}
        />
      </div>

      <div className="space-y-2">
        <h2 className="text-base font-bold text-slate-900 dark:text-white">
          تاریخچه تغییرات برنامه اجرایی
        </h2>
        <ActivityFeed items={activities} />
      </div>

      <ScheduleEventModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        initial={event}
        defaultDateJalali={event.eventDateJalali}
        projects={projects}
        employees={employees}
        teams={teams}
        statuses={statuses}
        redirectAfterConvert
      />

      <ConvertEntityModal
        open={convertOpen}
        onClose={() => setConvertOpen(false)}
        source={{
          kind: "SCHEDULE_EVENT",
          id: event.id,
          title: event.title,
          projectId: event.projectId,
          priority: event.priority,
          color: event.color,
          eventDateJalali: event.eventDateJalali,
          status: event.status as ScheduleStatus,
          assigneeIds: event.assigneeIds,
        }}
        projects={projects}
        employees={employees}
        statuses={statuses}
        redirectOnSuccess
      />
    </div>
  );
}
