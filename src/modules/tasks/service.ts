import type { Priority, Prisma, Task } from "@prisma/client";
import { db } from "@/lib/db";
import {
  formatJalaliAscii,
  getTehranDayBounds,
  parseJalaliToUtc,
} from "@/lib/jalali";
import { logActivity } from "@/modules/activity/service";
import type { MoveTaskInput, TaskInput } from "./validators";

export interface ListTasksFilters {
  search?: string;
  projectId?: string;
  assigneeId?: string;
  statusId?: string;
  priority?: Priority | "ALL";
  overdueOnly?: boolean;
  unassignedOnly?: boolean;
  deadlineFrom?: string;
  deadlineTo?: string;
}

function buildTaskSnapshot(t: Task, assigneeIds: string[]) {
  return {
    id: t.id,
    title: t.title,
    description: t.description,
    projectId: t.projectId,
    teamId: t.teamId,
    statusId: t.statusId,
    priority: t.priority,
    color: t.color,
    location: t.location,
    startDateJalali: t.startDate ? formatJalaliAscii(t.startDate) : "",
    deadlineJalali: t.deadline ? formatJalaliAscii(t.deadline) : "",
    assigneeIds: [...assigneeIds].sort(),
  };
}

export async function listKanbanData(filters: ListTasksFilters = {}) {
  const now = new Date();
  const { start: todayStart } = getTehranDayBounds(now);

  const deadlineFilter: Prisma.DateTimeNullableFilter = {};
  if (filters.deadlineFrom) {
    const d = parseJalaliToUtc(filters.deadlineFrom, "00:00");
    if (d) deadlineFilter.gte = d;
  }
  if (filters.deadlineTo) {
    const d = parseJalaliToUtc(filters.deadlineTo, "23:59");
    if (d) deadlineFilter.lte = d;
  }
  if (filters.overdueOnly) {
    deadlineFilter.lt = todayStart;
  }

  const where: Prisma.TaskWhereInput = {
    archivedAt: null,
    ...(filters.projectId ? { projectId: filters.projectId } : {}),
    ...(filters.statusId ? { statusId: filters.statusId } : {}),
    ...(filters.priority && filters.priority !== "ALL"
      ? { priority: filters.priority }
      : {}),
    ...(filters.assigneeId
      ? { assignees: { some: { employeeId: filters.assigneeId } } }
      : {}),
    ...(filters.unassignedOnly ? { assignees: { none: {} } } : {}),
    ...(filters.overdueOnly ? { status: { isCompleted: false } } : {}),
    ...(Object.keys(deadlineFilter).length > 0
      ? { deadline: deadlineFilter }
      : {}),
    ...(filters.search
      ? {
          OR: [
            { title: { contains: filters.search, mode: "insensitive" } },
            { description: { contains: filters.search, mode: "insensitive" } },
            { location: { contains: filters.search, mode: "insensitive" } },
            {
              project: {
                name: { contains: filters.search, mode: "insensitive" },
              },
            },
          ],
        }
      : {}),
  };

  const [statuses, tasks] = await Promise.all([
    db.taskStatus.findMany({ orderBy: { sortOrder: "asc" } }),
    db.task.findMany({
      where,
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      include: {
        project: { select: { id: true, code: true, name: true } },
        team: { select: { id: true, name: true } },
        status: {
          select: { id: true, slug: true, name: true, isCompleted: true },
        },
        assignees: {
          include: {
            employee: {
              select: { id: true, firstName: true, lastName: true },
            },
          },
        },
      },
    }),
  ]);

  return { statuses, tasks };
}

export async function getTaskDetail(id: string) {
  const task = await db.task.findFirst({
    where: { id, archivedAt: null },
    include: {
      project: { select: { id: true, code: true, name: true } },
      team: { select: { id: true, name: true } },
      status: true,
      assignees: {
        include: {
          employee: {
            select: { id: true, firstName: true, lastName: true, jobTitle: true },
          },
        },
      },
    },
  });

  if (!task) return null;

  const [attachments, activities] = await Promise.all([
    db.attachment.findMany({
      where: { entityType: "TASK", entityId: id },
      orderBy: { createdAt: "desc" },
    }),
    db.activityLog.findMany({
      where: { entityType: "TASK", entityId: id },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { actor: { select: { fullName: true } } },
    }),
  ]);

  return { task, attachments, activities };
}

export async function createTask(actorId: string, input: TaskInput) {
  const startDate = input.startDate ? parseJalaliToUtc(input.startDate) : null;
  const deadline = input.deadline
    ? parseJalaliToUtc(input.deadline, "23:59")
    : null;

  return db.$transaction(async (tx) => {
    const status = input.statusId
      ? await tx.taskStatus.findUnique({ where: { id: input.statusId } })
      : await tx.taskStatus.findUnique({ where: { slug: "REGISTERED" } });

    if (!status) {
      throw new Error("وضعیت تسک یافت نشد.");
    }

    const maxRow = await tx.task.aggregate({
      where: { statusId: status.id, archivedAt: null },
      _max: { sortOrder: true },
    });
    const nextSortOrder = (maxRow._max.sortOrder ?? -1) + 1;

    const task = await tx.task.create({
      data: {
        title: input.title,
        description: input.description || null,
        projectId: input.projectId,
        teamId: input.teamId || null,
        statusId: status.id,
        priority: input.priority,
        color: input.color || null,
        location: input.location || null,
        startDate,
        deadline,
        sortOrder: nextSortOrder,
        completedAt: status.isCompleted ? new Date() : null,
        assignees: {
          create: input.assigneeIds.map((employeeId) => ({ employeeId })),
        },
      },
    });

    await logActivity(tx, {
      actorId,
      entityType: "TASK",
      entityId: task.id,
      action: "CREATED",
      description: `ثبت تسک جدید: ${task.title}`,
      newData: buildTaskSnapshot(task, input.assigneeIds),
    });

    return task;
  });
}

export async function updateTask(
  actorId: string,
  id: string,
  input: TaskInput
) {
  const startDate = input.startDate ? parseJalaliToUtc(input.startDate) : null;
  const deadline = input.deadline
    ? parseJalaliToUtc(input.deadline, "23:59")
    : null;

  return db.$transaction(async (tx) => {
    const existing = await tx.task.findUnique({
      where: { id },
      include: { status: true, assignees: true },
    });
    if (!existing || existing.archivedAt) {
      throw new Error("تسک مورد نظر یافت نشد.");
    }

    const targetStatusId = input.statusId ?? existing.statusId;
    const targetStatus = await tx.taskStatus.findUnique({
      where: { id: targetStatusId },
    });
    if (!targetStatus) {
      throw new Error("وضعیت انتخاب‌شده نامعتبر است.");
    }

    let completedAt = existing.completedAt;
    if (targetStatus.isCompleted && !existing.status.isCompleted) {
      completedAt = new Date();
    } else if (!targetStatus.isCompleted && existing.status.isCompleted) {
      completedAt = null;
    }

    await tx.taskAssignee.deleteMany({ where: { taskId: id } });

    const updated = await tx.task.update({
      where: { id },
      data: {
        title: input.title,
        description: input.description || null,
        projectId: input.projectId,
        teamId: input.teamId || null,
        statusId: targetStatus.id,
        priority: input.priority,
        color: input.color || null,
        location: input.location || null,
        startDate,
        deadline,
        completedAt,
        assignees: {
          create: input.assigneeIds.map((employeeId) => ({ employeeId })),
        },
      },
    });

    const prevAssignees = existing.assignees.map((a) => a.employeeId).sort();
    const nextAssignees = [...input.assigneeIds].sort();
    const assigneeChanged =
      JSON.stringify(prevAssignees) !== JSON.stringify(nextAssignees);
    const deadlineChanged =
      (existing.deadline?.getTime() ?? null) !== (deadline?.getTime() ?? null);
    const statusChanged = existing.statusId !== targetStatus.id;

    const action = statusChanged
      ? "STATUS_CHANGED"
      : deadlineChanged
        ? "DEADLINE_CHANGED"
        : assigneeChanged
          ? "ASSIGNEE_CHANGED"
          : "UPDATED";

    await logActivity(tx, {
      actorId,
      entityType: "TASK",
      entityId: updated.id,
      action,
      description: `به‌روزرسانی تسک: ${updated.title}`,
      oldData: buildTaskSnapshot(existing, prevAssignees),
      newData: buildTaskSnapshot(updated, nextAssignees),
    });

    return updated;
  });
}

export function reorderColumnIds(
  orderedIds: string[],
  movingId: string,
  targetIndex: number
): string[] {
  const withoutMoving = orderedIds.filter((id) => id !== movingId);
  const clamped = Math.max(0, Math.min(targetIndex, withoutMoving.length));
  withoutMoving.splice(clamped, 0, movingId);
  return withoutMoving;
}

export async function moveTask(actorId: string, input: MoveTaskInput) {
  return db.$transaction(async (tx) => {
    const task = await tx.task.findUnique({
      where: { id: input.taskId },
      include: { status: true, assignees: true },
    });
    if (!task || task.archivedAt) {
      throw new Error("تسک مورد نظر یافت نشد.");
    }

    const targetStatus = await tx.taskStatus.findUnique({
      where: { id: input.targetStatusId },
    });
    if (!targetStatus) {
      throw new Error("ستون مقصد نامعتبر است.");
    }

    const columnTasks = await tx.task.findMany({
      where: { statusId: targetStatus.id, archivedAt: null },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      select: { id: true, sortOrder: true },
    });

    const newOrder = reorderColumnIds(
      columnTasks.map((t) => t.id),
      task.id,
      input.targetIndex
    );

    const statusChanged = task.statusId !== targetStatus.id;
    let completedAt = task.completedAt;
    if (targetStatus.isCompleted && !task.status.isCompleted) {
      completedAt = new Date();
    } else if (!targetStatus.isCompleted && task.status.isCompleted) {
      completedAt = null;
    }

    const taskAssignees = task.assignees.map((a) => a.employeeId);
    let movedTaskRecord = task;
    for (let idx = 0; idx < newOrder.length; idx++) {
      const id = newOrder[idx];
      if (id === task.id) {
        movedTaskRecord = await tx.task.update({
          where: { id },
          data: {
            statusId: targetStatus.id,
            sortOrder: idx,
            completedAt,
          },
          include: { status: true, assignees: true },
        });
      } else {
        const current = columnTasks.find((t) => t.id === id);
        if (current && current.sortOrder !== idx) {
          await tx.task.update({
            where: { id },
            data: { sortOrder: idx },
          });
        }
      }
    }

    await logActivity(tx, {
      actorId,
      entityType: "TASK",
      entityId: task.id,
      action: statusChanged ? "KANBAN_MOVED" : "KANBAN_REORDERED",
      description: statusChanged
        ? `جابه‌جایی تسک «${task.title}» به ستون «${targetStatus.name}»`
        : `تغییر ترتیب تسک «${task.title}» در ستون «${targetStatus.name}»`,
      oldData: {
        ...buildTaskSnapshot(task, taskAssignees),
        sortOrder: task.sortOrder,
      },
      newData: {
        ...buildTaskSnapshot(movedTaskRecord, taskAssignees),
        sortOrder: input.targetIndex,
      },
    });
  });
}

export async function archiveTask(actorId: string, id: string) {
  return db.$transaction(async (tx) => {
    const existing = await tx.task.findUnique({
      where: { id },
      include: { assignees: true },
    });
    if (!existing || existing.archivedAt) {
      throw new Error("تسک مورد نظر یافت نشد.");
    }

    const now = new Date();
    const updated = await tx.task.update({
      where: { id },
      data: { archivedAt: now },
    });

    await logActivity(tx, {
      actorId,
      entityType: "TASK",
      entityId: updated.id,
      action: "DELETED",
      description: `حذف تسک «${updated.title}»`,
      oldData: buildTaskSnapshot(
        existing,
        existing.assignees.map((a) => a.employeeId)
      ),
    });

    return updated;
  });
}
