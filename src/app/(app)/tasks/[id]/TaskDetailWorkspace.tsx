"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, CalendarPlus, Edit2, MapPin, Trash2 } from "lucide-react";
import { PRIORITY_LABELS, SCHEDULE_STATUS_LABELS } from "@/lib/labels";
import { toPersianDigits } from "@/lib/persian";
import { archiveTaskAction } from "@/modules/tasks/actions";
import { Badge, Button, Card } from "@/components/ui/primitives";
import {
  ActivityFeed,
  type ActivityFeedItem,
} from "@/components/shared/ActivityFeed";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import {
  FileAttachmentsCard,
  type AttachmentRow,
} from "@/components/shared/FileAttachmentsCard";
import { ScheduleEventModal } from "@/components/shared/ScheduleEventModal";
import {
  TaskFormModal,
  type EditableTaskData,
  type LookupOption,
  type TaskStatusOption,
} from "@/components/shared/TaskFormModal";

interface TaskDetailWorkspaceProps {
  task: EditableTaskData & {
    projectName: string;
    projectCode: string;
    teamName: string | null;
    statusName: string;
    statusColor: string;
    createdAtLabel: string;
    startDateLabel: string | null;
    deadlineLabel: string | null;
    completedAtLabel: string | null;
    assignees: { id: string; name: string; jobTitle: string | null }[];
  };
  scheduleEvents: {
    id: string;
    title: string;
    dateLabel: string;
    timeLabel: string;
    status: keyof typeof SCHEDULE_STATUS_LABELS;
    assignees: string[];
  }[];
  attachments: AttachmentRow[];
  activities: ActivityFeedItem[];
  projects: LookupOption[];
  employees: LookupOption[];
  teams: LookupOption[];
  statuses: TaskStatusOption[];
  todayJalali: string;
}

export function TaskDetailWorkspace({
  task,
  scheduleEvents,
  attachments,
  activities,
  projects,
  employees,
  teams,
  statuses,
  todayJalali,
}: TaskDetailWorkspaceProps) {
  const [editOpen, setEditOpen] = useState(false);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const pr = PRIORITY_LABELS[task.priority];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <Link
            href="/tasks"
            className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
          >
            <ArrowRight className="h-3.5 w-3.5" />
            <span>بازگشت به برد کانبان</span>
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              {task.title}
            </h1>
            <Badge
              className="text-white"
              style={{ backgroundColor: task.statusColor }}
            >
              {task.statusName}
            </Badge>
            <Badge className={pr.className}>{pr.label}</Badge>
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            پروژه:{" "}
            <Link
              href={`/projects/${task.projectId}`}
              className="text-blue-600 hover:underline dark:text-blue-400"
            >
              {task.projectName} ({task.projectCode})
            </Link>
            {task.teamName ? ` • تیم ${task.teamName}` : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" onClick={() => setScheduleOpen(true)}>
            <CalendarPlus className="h-4 w-4" />
            <span>زمان‌بندی برنامه</span>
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
            title="حذف تسک"
            description={
              scheduleEvents.length > 0
                ? `آیا از حذف تسک «${task.title}» مطمئن هستید؟ ${toPersianDigits(scheduleEvents.length)} برنامه اجرایی متصل به آن نیز به سطل زباله منتقل می‌شوند.`
                : `آیا از حذف تسک «${task.title}» مطمئن هستید؟ (به سطل زباله منتقل می‌شود)`
            }
            confirmLabel="حذف شود"
            onConfirm={() => archiveTaskAction(task.id, true)}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="p-5 lg:col-span-2 space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
              <p className="text-xs text-slate-500">تاریخ ثبت</p>
              <p className="mt-1 font-medium">{task.createdAtLabel}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
              <p className="text-xs text-slate-500">تاریخ شروع</p>
              <p className="mt-1 font-medium">
                {task.startDateLabel ?? "ثبت نشده"}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
              <p className="text-xs text-slate-500">مهلت (Deadline)</p>
              <p className="mt-1 font-medium">
                {task.deadlineLabel ?? "ثبت نشده"}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
              <p className="text-xs text-slate-500">تاریخ تکمیل</p>
              <p className="mt-1 font-medium">
                {task.completedAtLabel ?? "تکمیل نشده"}
              </p>
            </div>
          </div>

          {task.location && (
            <p className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
              <MapPin className="h-4 w-4 text-slate-400" />
              <span>{task.location}</span>
            </p>
          )}

          <div>
            <p className="text-xs font-medium text-slate-500 mb-1.5">
              مسئول یا مسئولان
            </p>
            {task.assignees.length === 0 ? (
              <p className="text-sm text-slate-400">مسئولی تعیین نشده است.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {task.assignees.map((a) => (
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
              {task.description || "توضیحی ثبت نشده است."}
            </p>
          </div>
        </Card>

        <FileAttachmentsCard
          entityType="TASK"
          entityId={task.id}
          attachments={attachments}
        />
      </div>

      {/* Linked Schedule Events */}
      <Card className="p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            برنامه‌های اجرایی متصل به این تسک
          </h2>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setScheduleOpen(true)}
          >
            افزودن برنامه اجرایی
          </Button>
        </div>

        {scheduleEvents.length === 0 ? (
          <p className="py-4 text-center text-sm text-slate-500">
            هنوز برنامه زمان‌بندی‌شده‌ای برای این تسک ثبت نشده است.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {scheduleEvents.map((ev) => {
              const st = SCHEDULE_STATUS_LABELS[ev.status];
              return (
                <li
                  key={ev.id}
                  className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
                >
                  <div>
                    <p className="font-medium text-slate-900 dark:text-white">
                      {ev.title}
                    </p>
                    <p className="text-xs text-slate-500">
                      {ev.dateLabel} • {ev.timeLabel}
                      {ev.assignees.length > 0
                        ? ` • ${ev.assignees.join("، ")}`
                        : ""}
                    </p>
                  </div>
                  <Badge className={st.className}>{st.label}</Badge>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <div className="space-y-2">
        <h2 className="text-base font-bold text-slate-900 dark:text-white">
          تاریخچه تغییرات تسک
        </h2>
        <ActivityFeed items={activities} />
      </div>

      <TaskFormModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        editing={task}
        projects={projects}
        employees={employees}
        teams={teams}
        statuses={statuses}
      />

      <ScheduleEventModal
        open={scheduleOpen}
        onClose={() => setScheduleOpen(false)}
        projects={projects}
        employees={employees}
        teams={teams}
        defaultDateJalali={todayJalali}
        initial={{
          title: task.title,
          projectId: task.projectId,
          taskId: task.id,
          teamId: task.teamId,
          location: task.location,
          assigneeIds: task.assigneeIds,
          eventDateJalali: todayJalali,
          hasTime: true,
          startTime: "09:00",
          endTime: "11:00",
        }}
      />
    </div>
  );
}
