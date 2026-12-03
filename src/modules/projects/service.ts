import type { Priority, Prisma, ProjectStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { parseJalaliToUtc } from "@/lib/jalali";
import { logActivity } from "@/modules/activity/service";
import type { ProjectInput } from "./validators";

export interface ListProjectsParams {
  search?: string;
  status?: ProjectStatus | "ALL";
  priority?: Priority | "ALL";
  page?: number;
  pageSize?: number;
}

export async function listProjects({
  search = "",
  status = "ALL",
  priority = "ALL",
  page = 1,
  pageSize = 15,
}: ListProjectsParams) {
  const where: Prisma.ProjectWhereInput = {
    archivedAt: null,
    ...(status !== "ALL" ? { status } : {}),
    ...(priority !== "ALL" ? { priority } : {}),
    ...(search
      ? {
          OR: [
            { code: { contains: search, mode: "insensitive" } },
            { name: { contains: search, mode: "insensitive" } },
            { clientName: { contains: search, mode: "insensitive" } },
            { projectType: { contains: search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const safePage = Math.max(1, page);
  const [items, total] = await Promise.all([
    db.project.findMany({
      where,
      orderBy: [{ createdAt: "desc" }],
      skip: (safePage - 1) * pageSize,
      take: pageSize,
      include: {
        _count: {
          select: {
            tasks: { where: { archivedAt: null } },
            scheduleEvents: { where: { archivedAt: null } },
            equipment: { where: { archivedAt: null } },
            invoices: { where: { archivedAt: null } },
          },
        },
      },
    }),
    db.project.count({ where }),
  ]);

  return { items, total, page: safePage, pageSize };
}

export async function getProjectDetail(id: string) {
  const project = await db.project.findFirst({
    where: { id, archivedAt: null },
    include: {
      tasks: {
        where: { archivedAt: null },
        orderBy: [{ createdAt: "desc" }],
        include: {
          status: true,
          assignees: {
            include: {
              employee: { select: { id: true, firstName: true, lastName: true, jobTitle: true } },
            },
          },
        },
      },
      scheduleEvents: {
        where: { archivedAt: null },
        orderBy: [{ eventDate: "desc" }],
        include: {
          assignees: {
            include: {
              employee: { select: { id: true, firstName: true, lastName: true, jobTitle: true } },
            },
          },
        },
      },
      equipment: {
        where: { archivedAt: null },
        orderBy: [{ createdAt: "desc" }],
      },
      invoices: {
        where: { archivedAt: null },
        orderBy: [{ receivedAt: "desc" }],
      },
    },
  });

  if (!project) return null;

  const [attachments, activities] = await Promise.all([
    db.attachment.findMany({
      where: { entityType: "PROJECT", entityId: id },
      orderBy: { createdAt: "desc" },
    }),
    db.activityLog.findMany({
      where: { entityType: "PROJECT", entityId: id },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { actor: { select: { fullName: true } } },
    }),
  ]);

  // Unique employees connected via project tasks or schedule events
  const peopleMap = new Map<
    string,
    { id: string; firstName: string; lastName: string; jobTitle: string | null }
  >();
  for (const t of project.tasks) {
    for (const a of t.assignees) {
      peopleMap.set(a.employee.id, a.employee);
    }
  }
  for (const ev of project.scheduleEvents) {
    for (const a of ev.assignees) {
      peopleMap.set(a.employee.id, a.employee);
    }
  }

  return {
    project,
    attachments,
    activities,
    relatedPeople: Array.from(peopleMap.values()),
  };
}

function toProjectDates(input: ProjectInput) {
  return {
    startDate: input.startDate ? parseJalaliToUtc(input.startDate) : null,
    expectedEndDate: input.expectedEndDate
      ? parseJalaliToUtc(input.expectedEndDate)
      : null,
    actualEndDate: input.actualEndDate
      ? parseJalaliToUtc(input.actualEndDate)
      : null,
  };
}

export async function createProject(actorId: string, input: ProjectInput) {
  const dates = toProjectDates(input);

  return db.$transaction(async (tx) => {
    const duplicate = await tx.project.findUnique({
      where: { code: input.code },
      select: { id: true },
    });
    if (duplicate) {
      throw new Error("کد پروژه تکراری است.");
    }

    const project = await tx.project.create({
      data: {
        code: input.code,
        name: input.name,
        clientName: input.clientName,
        projectType: input.projectType || null,
        address: input.address || null,
        description: input.description || null,
        status: input.status,
        priority: input.priority,
        ...dates,
      },
    });

    await logActivity(tx, {
      actorId,
      entityType: "PROJECT",
      entityId: project.id,
      action: "CREATED",
      description: `ثبت پروژه جدید: ${project.name} (${project.code})`,
      newData: {
        code: project.code,
        name: project.name,
        clientName: project.clientName,
        status: project.status,
      },
    });

    return project;
  });
}

export async function updateProject(
  actorId: string,
  id: string,
  input: ProjectInput
) {
  const dates = toProjectDates(input);

  return db.$transaction(async (tx) => {
    const existing = await tx.project.findUnique({ where: { id } });
    if (!existing || existing.archivedAt) {
      throw new Error("پروژه مورد نظر یافت نشد.");
    }

    if (existing.code !== input.code) {
      const duplicate = await tx.project.findUnique({
        where: { code: input.code },
        select: { id: true },
      });
      if (duplicate) {
        throw new Error("کد پروژه تکراری است.");
      }
    }

    const updated = await tx.project.update({
      where: { id },
      data: {
        code: input.code,
        name: input.name,
        clientName: input.clientName,
        projectType: input.projectType || null,
        address: input.address || null,
        description: input.description || null,
        status: input.status,
        priority: input.priority,
        ...dates,
      },
    });

    await logActivity(tx, {
      actorId,
      entityType: "PROJECT",
      entityId: updated.id,
      action: existing.status !== updated.status ? "STATUS_CHANGED" : "UPDATED",
      description:
        existing.status !== updated.status
          ? `تغییر وضعیت پروژه «${updated.name}»`
          : `ویرایش پروژه «${updated.name}»`,
      oldData: {
        code: existing.code,
        name: existing.name,
        status: existing.status,
        priority: existing.priority,
      },
      newData: {
        code: updated.code,
        name: updated.name,
        status: updated.status,
        priority: updated.priority,
      },
    });

    return updated;
  });
}

export async function archiveProject(actorId: string, id: string) {
  return db.$transaction(async (tx) => {
    const existing = await tx.project.findUnique({ where: { id } });
    if (!existing || existing.archivedAt) {
      throw new Error("پروژه مورد نظر یافت نشد.");
    }

    const now = new Date();
    const [archivedTasks, archivedEvents] = await Promise.all([
      tx.task.updateMany({
        where: { projectId: id, archivedAt: null },
        data: { archivedAt: now },
      }),
      tx.scheduleEvent.updateMany({
        where: { projectId: id, archivedAt: null },
        data: { archivedAt: now },
      }),
    ]);

    const updated = await tx.project.update({
      where: { id },
      data: { archivedAt: now, status: "ARCHIVED" },
    });

    await logActivity(tx, {
      actorId,
      entityType: "PROJECT",
      entityId: updated.id,
      action: "DELETED",
      description: `حذف پروژه «${updated.name}» (${updated.code}) به‌همراه ${archivedTasks.count} تسک و ${archivedEvents.count} برنامه متصل`,
      oldData: { status: existing.status },
      newData: {
        status: "ARCHIVED",
        cascadedTasks: archivedTasks.count,
        cascadedEvents: archivedEvents.count,
      },
    });

    return updated;
  });
}
