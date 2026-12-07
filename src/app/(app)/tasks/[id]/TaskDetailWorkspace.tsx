"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeftRight, Edit2, MapPin, Trash2 } from "lucide-react";
import { PRIORITY_LABELS } from "@/lib/labels";
import { archiveTaskAction } from "@/modules/tasks/actions";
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
  attachments,
  activities,
  projects,
  employees,
  teams,
  statuses,
  todayJalali,
}: TaskDetailWorkspaceProps) {
  const [editOpen, setEditOpen] = useState(false);
  const [convertOpen, setConvertOpen] = useState(false);
  const pr = PRIORITY_LABELS[task.priority];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <SmartBackButton
            fallbackHref="/tasks"
            fallbackLabel="بازگشت به برد کانبان"
          />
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
          <Button
            type="button"
            variant="outline"
            onClick={() => setConvertOpen(true)}
          >
            <ArrowLeftRight className="h-4 w-4" />
            <span>تبدیل به برنامه اجرایی</span>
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
            description={`آیا از حذف تسک «${task.title}» مطمئن هستید؟ (به سطل زباله منتقل می‌شود)`}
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
        redirectAfterConvert
      />

      <ConvertEntityModal
        open={convertOpen}
        onClose={() => setConvertOpen(false)}
        source={{
          kind: "TASK",
          id: task.id,
          title: task.title,
          projectId: task.projectId,
          priority: task.priority,
          color: task.color,
          startDateJalali: task.startDateJalali,
          deadlineJalali: task.deadlineJalali,
          assigneeIds: task.assigneeIds,
        }}
        projects={projects}
        employees={employees}
        statuses={statuses}
        defaultDateJalali={todayJalali}
        redirectOnSuccess
      />
    </div>
  );
}
