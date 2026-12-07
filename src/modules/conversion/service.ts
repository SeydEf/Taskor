import type { ScheduleStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { parseJalaliToUtc } from "@/lib/jalali";
import { logActivity } from "@/modules/activity/service";
import {
  detectScheduleConflicts,
  type ScheduleConflict,
} from "@/modules/capacity/overlap";
import type {
  ConvertScheduleToTaskInput,
  ConvertTaskToScheduleInput,
} from "./validators";

const SCHEDULE_TO_TASK_SLUG: Record<ScheduleStatus, string> = {
  PLANNED: "PENDING",
  IN_PROGRESS: "IN_PROGRESS",
  COMPLETED: "DONE",
  CANCELLED: "CANCELLED",
};

export type ConvertToScheduleResult =
  | { ok: true; eventId: string }
  | { ok: false; requiresOverride: true; conflicts: ScheduleConflict[] }
  | { ok: false; requiresOverride?: false; error: string };

export async function convertTaskToScheduleEvent(
  actorId: string,
  input: ConvertTaskToScheduleInput
): Promise<ConvertToScheduleResult> {
  const eventDate = parseJalaliToUtc(input.eventDate, "00:00");
  if (!eventDate) {
    return { ok: false, error: "تاریخ برنامه معتبر نیست." };
  }

  const startAt =
    input.hasTime && input.startTime
      ? parseJalaliToUtc(input.eventDate, input.startTime)
      : null;
  const endAt =
    input.hasTime && input.endTime
      ? parseJalaliToUtc(input.eventDate, input.endTime)
      : null;

  return db.$transaction(async (tx) => {
    const task = await tx.task.findUnique({
      where: { id: input.taskId },
      select: {
        id: true,
        title: true,
        description: true,
        projectId: true,
        teamId: true,
        location: true,
        archivedAt: true,
      },
    });
    if (!task || task.archivedAt) {
      return { ok: false, error: "تسک مورد نظر یافت نشد." };
    }

    const employeeIds = input.assigneeIds;
    const conflicts =
      input.status === "CANCELLED"
        ? []
        : await detectScheduleConflicts(tx, {
          startAt,
          endAt,
          employeeIds,
        });

    if (conflicts.length > 0 && !input.confirmConflictOverride) {
      return { ok: false, requiresOverride: true, conflicts };
    }

    const maxRow = await tx.scheduleEvent.aggregate({
      where: { status: input.status, archivedAt: null },
      _max: { sortOrder: true },
    });
    const nextSortOrder = (maxRow._max.sortOrder ?? -1) + 1;

    const createdEvent = await tx.scheduleEvent.create({
      data: {
        title: task.title,
        description: task.description,
        projectId: task.projectId,
        teamId: task.teamId,
        location: task.location,
        eventDate,
        startAt,
        endAt,
        status: input.status,
        priority: input.priority,
        color: input.color || null,
        sortOrder: nextSortOrder,
        overrideConflictNote:
          conflicts.length > 0
            ? input.overrideConflictNote || "تایید تداخل هنگام تبدیل از تسک"
            : null,
        assignees: {
          create: employeeIds.map((employeeId) => ({ employeeId })),
        },
      },
    });

    const movedAttachments = await tx.attachment.updateMany({
      where: { entityType: "TASK", entityId: task.id },
      data: { entityType: "SCHEDULE_EVENT", entityId: createdEvent.id },
    });

    await tx.task.delete({ where: { id: task.id } });

    await logActivity(tx, {
      actorId,
      entityType: "SCHEDULE_EVENT",
      entityId: createdEvent.id,
      action: "CONVERTED_FROM_TASK",
      description: `تبدیل تسک «${task.title}» به برنامه اجرایی`,
      newData: {
        sourceTaskId: task.id,
        movedAttachments: movedAttachments.count,
      },
    });

    return { ok: true, eventId: createdEvent.id };
  });
}

export async function convertScheduleEventToTask(
  actorId: string,
  input: ConvertScheduleToTaskInput
): Promise<{ ok: true; taskId: string } | { ok: false; error: string }> {
  const startDate = input.startDate ? parseJalaliToUtc(input.startDate) : null;
  const deadline = input.deadline
    ? parseJalaliToUtc(input.deadline, "23:59")
    : null;

  return db.$transaction(async (tx) => {
    const ev = await tx.scheduleEvent.findUnique({
      where: { id: input.eventId },
      select: {
        id: true,
        title: true,
        description: true,
        teamId: true,
        location: true,
        status: true,
        archivedAt: true,
      },
    });
    if (!ev || ev.archivedAt) {
      return { ok: false, error: "برنامه اجرایی مورد نظر یافت نشد." };
    }

    const project = await tx.project.findFirst({
      where: { id: input.projectId, archivedAt: null },
      select: { id: true },
    });
    if (!project) {
      return { ok: false, error: "پروژه انتخاب‌شده یافت نشد." };
    }

    const status = input.statusId
      ? await tx.taskStatus.findUnique({ where: { id: input.statusId } })
      : await tx.taskStatus.findUnique({
        where: { slug: SCHEDULE_TO_TASK_SLUG[ev.status] ?? "REGISTERED" },
      });
    if (!status) {
      return { ok: false, error: "وضعیت مقصد تسک یافت نشد." };
    }

    const maxRow = await tx.task.aggregate({
      where: { statusId: status.id, archivedAt: null },
      _max: { sortOrder: true },
    });
    const nextSortOrder = (maxRow._max.sortOrder ?? -1) + 1;

    const createdTask = await tx.task.create({
      data: {
        title: ev.title,
        description: ev.description,
        projectId: project.id,
        teamId: ev.teamId,
        statusId: status.id,
        priority: input.priority,
        color: input.color || null,
        location: ev.location,
        startDate,
        deadline,
        completedAt: status.isCompleted ? new Date() : null,
        sortOrder: nextSortOrder,
        assignees: {
          create: input.assigneeIds.map((employeeId) => ({ employeeId })),
        },
      },
    });

    const movedAttachments = await tx.attachment.updateMany({
      where: { entityType: "SCHEDULE_EVENT", entityId: ev.id },
      data: { entityType: "TASK", entityId: createdTask.id },
    });

    await tx.scheduleEvent.delete({ where: { id: ev.id } });

    await logActivity(tx, {
      actorId,
      entityType: "TASK",
      entityId: createdTask.id,
      action: "CONVERTED_FROM_SCHEDULE_EVENT",
      description: `تبدیل برنامه اجرایی «${ev.title}» به تسک`,
      newData: {
        sourceEventId: ev.id,
        movedAttachments: movedAttachments.count,
      },
    });

    return { ok: true, taskId: createdTask.id };
  });
}
