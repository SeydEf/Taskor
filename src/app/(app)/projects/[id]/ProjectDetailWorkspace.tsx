"use client";

import Link from "next/link";
import { useState } from "react";
import { Edit2, MapPin, Trash2 } from "lucide-react";
import { PRIORITY_LABELS, PROJECT_STATUS_LABELS } from "@/lib/labels";
import { formatToman, toPersianDigits } from "@/lib/persian";
import { archiveProjectAction } from "@/modules/projects/actions";
import { Badge, Button, Card } from "@/components/ui/primitives";
import {
  ActivityFeed,
  type ActivityFeedItem,
} from "@/components/shared/ActivityFeed";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { SmartBackButton } from "@/components/shared/SmartBackButton";
import {
  FileAttachmentsCard,
  type AttachmentRow,
} from "@/components/shared/FileAttachmentsCard";
import {
  ProjectFormModal,
  type EditableProject,
} from "../ProjectFormModal";

type DetailTab =
  | "overview"
  | "tasks"
  | "schedule"
  | "people"
  | "equipment"
  | "invoices"
  | "files"
  | "activity";

interface ProjectDetailWorkspaceProps {
  project: EditableProject & {
    startDateLabel: string | null;
    expectedEndDateLabel: string | null;
    actualEndDateLabel: string | null;
  };
  tasks: {
    id: string;
    title: string;
    statusName: string;
    statusColor: string;
    priority: keyof typeof PRIORITY_LABELS;
    deadlineLabel: string | null;
    assignees: string[];
  }[];
  scheduleEvents: {
    id: string;
    title: string;
    dateLabel: string;
    timeRangeLabel: string | null;
    assignees: string[];
  }[];
  relatedPeople: {
    id: string;
    firstName: string;
    lastName: string;
    jobTitle: string | null;
  }[];
  equipment: {
    id: string;
    trackingCode: string;
    name: string;
    serialNumber: string | null;
    status: string;
  }[];
  invoices: {
    id: string;
    invoiceNumber: string;
    vendor: string;
    amount: string;
    status: string;
  }[];
  attachments: AttachmentRow[];
  activities: ActivityFeedItem[];
}

export function ProjectDetailWorkspace({
  project,
  tasks,
  scheduleEvents,
  relatedPeople,
  equipment,
  invoices,
  attachments,
  activities,
}: ProjectDetailWorkspaceProps) {
  const [tab, setTab] = useState<DetailTab>("overview");
  const [editOpen, setEditOpen] = useState(false);

  const st = PROJECT_STATUS_LABELS[project.status];
  const pr = PRIORITY_LABELS[project.priority];

  const tabs: { key: DetailTab; label: string; count?: number }[] = [
    { key: "overview", label: "اطلاعات کلی" },
    { key: "tasks", label: "تسک‌ها", count: tasks.length },
    { key: "schedule", label: "برنامه‌های اجرایی", count: scheduleEvents.length },
    { key: "people", label: "افراد مرتبط", count: relatedPeople.length },
    { key: "equipment", label: "تجهیزات", count: equipment.length },
    { key: "invoices", label: "فاکتورها", count: invoices.length },
    { key: "files", label: "فایل‌ها", count: attachments.length },
    { key: "activity", label: "تاریخچه عملیات", count: activities.length },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <SmartBackButton
            fallbackHref="/projects"
            fallbackLabel="بازگشت به فهرست پروژه‌ها"
          />
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              {project.name}
            </h1>
            <Badge className="font-mono text-xs">{project.code}</Badge>
            <Badge className={st.className}>{st.label}</Badge>
            <Badge className={pr.className}>{pr.label}</Badge>
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            کارفرما: {project.clientName}
            {project.projectType ? ` • ${project.projectType}` : ""}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => setEditOpen(true)}
          >
            <Edit2 className="h-4 w-4" />
            <span>ویرایش پروژه</span>
          </Button>
          <ConfirmDialog
            triggerLabel="حذف پروژه"
            triggerIcon={<Trash2 className="h-4 w-4 text-rose-500" />}
            triggerVariant="outline"
            triggerSize="md"
            title="حذف پروژه"
            description={
              tasks.length > 0 || scheduleEvents.length > 0
                ? `این پروژه دارای ${toPersianDigits(tasks.length)} تسک و ${toPersianDigits(scheduleEvents.length)} برنامه اجرایی است که هم‌زمان به سطل زباله منتقل می‌شوند. ادامه می‌دهید؟`
                : `آیا از حذف پروژه «${project.name}» مطمئن هستید؟`
            }
            confirmLabel="حذف شود"
            onConfirm={() => archiveProjectAction(project.id, true)}
          />
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1.5 overflow-x-auto pb-2 border-b border-slate-200 dark:border-slate-800">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`shrink-0 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
              tab === t.key
                ? "bg-blue-600 text-white"
                : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            }`}
          >
            {t.label}
            {t.count !== undefined && (
              <span className="ms-1.5 opacity-80">
                ({toPersianDigits(t.count)})
              </span>
            )}
          </button>
        ))}
      </div>

      {tab === "overview" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Card className="p-5 lg:col-span-2 space-y-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              مشخصات پروژه
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
                <p className="text-xs text-slate-500">تاریخ شروع</p>
                <p className="mt-1 font-medium">
                  {project.startDateLabel ?? "ثبت نشده"}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
                <p className="text-xs text-slate-500">پایان پیش‌بینی‌شده</p>
                <p className="mt-1 font-medium">
                  {project.expectedEndDateLabel ?? "ثبت نشده"}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
                <p className="text-xs text-slate-500">پایان واقعی</p>
                <p className="mt-1 font-medium">
                  {project.actualEndDateLabel ?? "ثبت نشده"}
                </p>
              </div>
            </div>

            {project.address && (
              <p className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
                <MapPin className="h-4 w-4 text-slate-400 shrink-0" />
                <span>{project.address}</span>
              </p>
            )}

            <div className="space-y-1">
              <p className="text-xs font-medium text-slate-500">توضیحات</p>
              <p className="text-sm leading-6 text-slate-700 dark:text-slate-300 whitespace-pre-line">
                {project.description || "توضیحی ثبت نشده است."}
              </p>
            </div>
          </Card>

          <FileAttachmentsCard
            entityType="PROJECT"
            entityId={project.id}
            attachments={attachments}
          />
        </div>
      )}

      {tab === "tasks" && (
        <Card className="p-5">
          {tasks.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">
              هنوز تسکی برای این پروژه ثبت نشده است (مدیریت تسک و کانبان در فاز ۳ اضافه می‌شود).
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {tasks.map((t) => (
                <li key={t.id} className="py-3 flex items-center justify-between gap-3 text-sm">
                  <div>
                    <p className="font-medium text-slate-900 dark:text-white">{t.title}</p>
                    <p className="text-xs text-slate-500">
                      {t.assignees.length > 0 ? t.assignees.join("، ") : "بدون مسئول"}
                      {t.deadlineLabel ? ` • سررسید: ${t.deadlineLabel}` : ""}
                    </p>
                  </div>
                  <Badge>{t.statusName}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {tab === "schedule" && (
        <Card className="p-5">
          {scheduleEvents.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">
              هنوز برنامه اجرایی برای این پروژه ثبت نشده است (تقویم و برنامه روزانه در فاز ۳).
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {scheduleEvents.map((ev) => (
                <li key={ev.id} className="py-3 flex items-center justify-between gap-3 text-sm">
                  <div>
                    <Link
                      href={`/schedule/${ev.id}`}
                      className="font-medium text-slate-900 hover:text-blue-600 dark:text-white dark:hover:text-blue-400"
                    >
                      {ev.title}
                    </Link>
                    <p className="text-xs text-slate-500">
                      {ev.dateLabel}
                      {ev.timeRangeLabel ? ` • ${ev.timeRangeLabel}` : ""}
                    </p>
                  </div>
                  <span className="text-xs text-slate-500">
                    {ev.assignees.join("، ")}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {tab === "people" && (
        <Card className="p-5">
          {relatedPeople.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">
              پس از اختصاص تسک یا برنامه اجرایی به نیروها، افراد درگیر در این پروژه اینجا نمایش داده می‌شوند.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {relatedPeople.map((emp) => (
                <div
                  key={emp.id}
                  className="rounded-xl border border-slate-200 p-3 dark:border-slate-800"
                >
                  <p className="font-medium text-slate-900 dark:text-white">
                    {emp.firstName} {emp.lastName}
                  </p>
                  {emp.jobTitle && (
                    <p className="text-xs text-slate-500">{emp.jobTitle}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {tab === "equipment" && (
        <Card className="p-5">
          {equipment.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">
              تجهیزی به این پروژه متصل نشده است (ماژول تجهیزات در فاز ۵).
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {equipment.map((eq) => (
                <li key={eq.id} className="py-3 flex items-center justify-between text-sm">
                  <span>{eq.name} ({eq.trackingCode})</span>
                  <Badge>{eq.status}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {tab === "invoices" && (
        <Card className="p-5">
          {invoices.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">
              فاکتوری به این پروژه متصل نشده است (ماژول فاکتورها در فاز ۵).
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {invoices.map((inv) => (
                <li key={inv.id} className="py-3 flex items-center justify-between text-sm">
                  <span>شماره {toPersianDigits(inv.invoiceNumber)} - {inv.vendor}</span>
                  <span>{formatToman(BigInt(inv.amount))}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {tab === "files" && (
        <FileAttachmentsCard
          entityType="PROJECT"
          entityId={project.id}
          attachments={attachments}
        />
      )}

      {tab === "activity" && (
        <ActivityFeed
          items={activities}
          collapsible
          title="تاریخچه فعالیت‌های پروژه"
        />
      )}

      <ProjectFormModal
        open={editOpen}
        editing={project}
        onClose={() => setEditOpen(false)}
      />
    </div>
  );
}
