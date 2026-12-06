import { db } from "@/lib/db";
import { logActivity } from "@/modules/activity/service";

export type TrashEntityType =
  | "PROJECT"
  | "EMPLOYEE"
  | "TEAM"
  | "TASK"
  | "SCHEDULE_EVENT"
  | "EQUIPMENT"
  | "INVOICE";

export interface TrashItem {
  id: string;
  entityType: TrashEntityType;
  title: string;
  subtitle: string;
  archivedAt: Date;
  canPurge: boolean;
  purgeBlockReason: string | null;
}

export function evaluatePurgeEligibility(counts: {
  tasks?: number;
  scheduleEvents?: number;
  equipment?: number;
  invoices?: number;
  attachments?: number;
  taskAssignments?: number;
  eventAssignments?: number;
  ledTeams?: number;
  hasAdminUser?: boolean;
  movements?: number;
}): { canPurge: boolean; reason: string | null } {
  const reasons: string[] = [];
  if (counts.tasks) reasons.push("دارای تسک متصل");
  if (counts.scheduleEvents) reasons.push("دارای برنامه اجرایی");
  if (counts.equipment) reasons.push("دارای تجهیز متصل");
  if (counts.invoices) reasons.push("دارای فاکتور متصل");
  if (counts.attachments) reasons.push("دارای فایل پیوست");
  if (counts.taskAssignments) reasons.push("دارای سابقه تسک");
  if (counts.eventAssignments) reasons.push("دارای سابقه برنامه");
  if (counts.ledTeams) reasons.push("سرپرست تیم");
  if (counts.hasAdminUser) reasons.push("متصل به حساب کاربری");
  if (counts.movements) reasons.push("دارای سابقه گردش تجهیز");

  if (reasons.length > 0) {
    return { canPurge: false, reason: reasons.join("، ") };
  }
  return { canPurge: true, reason: null };
}

export async function listTrashItems(): Promise<TrashItem[]> {
  const [projects, employees, teams, tasks, events, equipmentList, invoices] =
    await Promise.all([
    db.project.findMany({
      where: { archivedAt: { not: null } },
      orderBy: { archivedAt: "desc" },
      include: {
        _count: {
          select: {
            tasks: true,
            scheduleEvents: true,
            equipment: true,
            invoices: true,
          },
        },
      },
    }),
    db.employee.findMany({
      where: { archivedAt: { not: null } },
      orderBy: { archivedAt: "desc" },
      include: {
        adminUser: { select: { id: true } },
        _count: {
          select: {
            taskAssignments: true,
            eventAssignments: true,
            ledTeams: true,
          },
        },
      },
    }),
    db.team.findMany({
      where: { archivedAt: { not: null } },
      orderBy: { archivedAt: "desc" },
      include: {
        _count: { select: { tasks: true, scheduleEvents: true } },
      },
    }),
    db.task.findMany({
      where: { archivedAt: { not: null } },
      orderBy: { archivedAt: "desc" },
      include: {
        project: { select: { name: true, code: true } },
        _count: { select: { equipment: true } },
      },
    }),
    db.scheduleEvent.findMany({
      where: { archivedAt: { not: null } },
      orderBy: { archivedAt: "desc" },
      include: {
        project: { select: { name: true } },
      },
    }),
    db.equipment.findMany({
      where: { archivedAt: { not: null } },
      orderBy: { archivedAt: "desc" },
      include: {
        _count: { select: { movements: true } },
      },
    }),
    db.invoice.findMany({
      where: { archivedAt: { not: null } },
      orderBy: { archivedAt: "desc" },
    }),
  ]);

  const attachmentIds = [
    ...projects.map((p) => p.id),
    ...tasks.map((t) => t.id),
    ...events.map((ev) => ev.id),
    ...equipmentList.map((e) => e.id),
    ...invoices.map((i) => i.id),
  ];
  const attachmentCounts =
    attachmentIds.length > 0
      ? await db.attachment.groupBy({
          by: ["entityId"],
          where: { entityId: { in: attachmentIds } },
          _count: { _all: true },
        })
      : [];
  const attMap = new Map(
    attachmentCounts.map((a) => [a.entityId, a._count._all])
  );

  const items: TrashItem[] = [];

  for (const p of projects) {
    const check = evaluatePurgeEligibility({
      tasks: p._count.tasks,
      scheduleEvents: p._count.scheduleEvents,
      equipment: p._count.equipment,
      invoices: p._count.invoices,
      attachments: attMap.get(p.id) ?? 0,
    });
    items.push({
      id: p.id,
      entityType: "PROJECT",
      title: `${p.name} (${p.code})`,
      subtitle: `کارفرما: ${p.clientName}`,
      archivedAt: p.archivedAt!,
      canPurge: check.canPurge,
      purgeBlockReason: check.reason,
    });
  }

  for (const e of employees) {
    const check = evaluatePurgeEligibility({
      taskAssignments: e._count.taskAssignments,
      eventAssignments: e._count.eventAssignments,
      ledTeams: e._count.ledTeams,
      hasAdminUser: Boolean(e.adminUser),
    });
    items.push({
      id: e.id,
      entityType: "EMPLOYEE",
      title: `${e.firstName} ${e.lastName}`,
      subtitle: e.jobTitle || "نیروی فنی",
      archivedAt: e.archivedAt!,
      canPurge: check.canPurge,
      purgeBlockReason: check.reason,
    });
  }

  for (const tm of teams) {
    const check = evaluatePurgeEligibility({
      tasks: tm._count.tasks,
      scheduleEvents: tm._count.scheduleEvents,
    });
    items.push({
      id: tm.id,
      entityType: "TEAM",
      title: tm.name,
      subtitle: tm.description || "تیم اجرایی",
      archivedAt: tm.archivedAt!,
      canPurge: check.canPurge,
      purgeBlockReason: check.reason,
    });
  }

  for (const t of tasks) {
    const check = evaluatePurgeEligibility({
      equipment: t._count.equipment,
      attachments: attMap.get(t.id) ?? 0,
    });
    items.push({
      id: t.id,
      entityType: "TASK",
      title: t.title,
      subtitle: `پروژه: ${t.project.name} (${t.project.code})`,
      archivedAt: t.archivedAt!,
      canPurge: check.canPurge,
      purgeBlockReason: check.reason,
    });
  }

  for (const ev of events) {
    const check = evaluatePurgeEligibility({
      attachments: attMap.get(ev.id) ?? 0,
    });
    items.push({
      id: ev.id,
      entityType: "SCHEDULE_EVENT",
      title: ev.title,
      subtitle: ev.project?.name ? `پروژه: ${ev.project.name}` : "برنامه مستقل",
      archivedAt: ev.archivedAt!,
      canPurge: check.canPurge,
      purgeBlockReason: check.reason,
    });
  }

  for (const eq of equipmentList) {
    const check = evaluatePurgeEligibility({
      movements: eq._count.movements,
      attachments: attMap.get(eq.id) ?? 0,
    });
    items.push({
      id: eq.id,
      entityType: "EQUIPMENT",
      title: `${eq.name} (${eq.trackingCode})`,
      subtitle: eq.serialNumber ? `سریال: ${eq.serialNumber}` : "تجهیز",
      archivedAt: eq.archivedAt!,
      canPurge: check.canPurge,
      purgeBlockReason: check.reason,
    });
  }

  for (const inv of invoices) {
    const check = evaluatePurgeEligibility({
      attachments: attMap.get(inv.id) ?? 0,
    });
    items.push({
      id: inv.id,
      entityType: "INVOICE",
      title: `فاکتور ${inv.invoiceNumber} — ${inv.vendor}`,
      subtitle: `مبلغ: ${inv.amount.toString()} تومان`,
      archivedAt: inv.archivedAt!,
      canPurge: check.canPurge,
      purgeBlockReason: check.reason,
    });
  }

  return items.sort((a, b) => b.archivedAt.getTime() - a.archivedAt.getTime());
}

export async function restoreTrashItem(
  actorId: string,
  entityType: TrashEntityType,
  id: string
): Promise<void> {
  await db.$transaction(async (tx) => {
    switch (entityType) {
      case "PROJECT": {
        const p = await tx.project.findUnique({ where: { id } });
        if (!p || !p.archivedAt) throw new Error("پروژه در سطل زباله یافت نشد.");
        await tx.project.update({
          where: { id },
          data: { archivedAt: null, status: "ACTIVE" },
        });
        await logActivity(tx, {
          actorId,
          entityType: "PROJECT",
          entityId: id,
          action: "RESTORED",
          description: `بازیابی پروژه: ${p.name} (${p.code})`,
        });
        return;
      }
      case "EMPLOYEE": {
        const e = await tx.employee.findUnique({ where: { id } });
        if (!e || !e.archivedAt) throw new Error("نیرو در سطل زباله یافت نشد.");
        await tx.employee.update({
          where: { id },
          data: { archivedAt: null, isActive: true },
        });
        await logActivity(tx, {
          actorId,
          entityType: "EMPLOYEE",
          entityId: id,
          action: "RESTORED",
          description: `بازیابی نیرو: ${e.firstName} ${e.lastName}`,
        });
        return;
      }
      case "TEAM": {
        const tm = await tx.team.findUnique({ where: { id } });
        if (!tm || !tm.archivedAt) throw new Error("تیم در سطل زباله یافت نشد.");
        await tx.team.update({ where: { id }, data: { archivedAt: null } });
        await logActivity(tx, {
          actorId,
          entityType: "TEAM",
          entityId: id,
          action: "RESTORED",
          description: `بازیابی تیم: ${tm.name}`,
        });
        return;
      }
      case "TASK": {
        const t = await tx.task.findUnique({
          where: { id },
          include: { project: { select: { archivedAt: true } } },
        });
        if (!t || !t.archivedAt) throw new Error("تسک در سطل زباله یافت نشد.");
        if (t.project.archivedAt) {
          throw new Error("ابتدا پروژه مرتبط با این تسک را بازیابی کنید.");
        }
        await tx.task.update({ where: { id }, data: { archivedAt: null } });
        await logActivity(tx, {
          actorId,
          entityType: "TASK",
          entityId: id,
          action: "RESTORED",
          description: `بازیابی تسک: ${t.title}`,
        });
        return;
      }
      case "SCHEDULE_EVENT": {
        const ev = await tx.scheduleEvent.findUnique({
          where: { id },
          include: {
            project: { select: { archivedAt: true } },
          },
        });
        if (!ev || !ev.archivedAt) throw new Error("برنامه در سطل زباله یافت نشد.");
        if (ev.project?.archivedAt) {
          throw new Error("ابتدا پروژه مرتبط با این برنامه را بازیابی کنید.");
        }
        await tx.scheduleEvent.update({
          where: { id },
          data: { archivedAt: null },
        });
        await logActivity(tx, {
          actorId,
          entityType: "SCHEDULE_EVENT",
          entityId: id,
          action: "RESTORED",
          description: `بازیابی برنامه: ${ev.title}`,
        });
        return;
      }
      case "EQUIPMENT": {
        const eq = await tx.equipment.findUnique({ where: { id } });
        if (!eq || !eq.archivedAt) throw new Error("تجهیز در سطل زباله یافت نشد.");
        await tx.equipment.update({ where: { id }, data: { archivedAt: null } });
        await logActivity(tx, {
          actorId,
          entityType: "EQUIPMENT",
          entityId: id,
          action: "RESTORED",
          description: `بازیابی تجهیز: ${eq.name} (${eq.trackingCode})`,
        });
        return;
      }
      case "INVOICE": {
        const inv = await tx.invoice.findUnique({ where: { id } });
        if (!inv || !inv.archivedAt) throw new Error("فاکتور در سطل زباله یافت نشد.");
        await tx.invoice.update({ where: { id }, data: { archivedAt: null } });
        await logActivity(tx, {
          actorId,
          entityType: "INVOICE",
          entityId: id,
          action: "RESTORED",
          description: `بازیابی فاکتور: ${inv.invoiceNumber}`,
        });
      }
    }
  });
}

export async function purgeTrashItem(
  actorId: string,
  entityType: TrashEntityType,
  id: string
): Promise<void> {
  await db.$transaction(async (tx) => {
    switch (entityType) {
      case "PROJECT": {
        const p = await tx.project.findUnique({
          where: { id },
          include: {
            _count: {
              select: {
                tasks: true,
                scheduleEvents: true,
                equipment: true,
                invoices: true,
              },
            },
          },
        });
        if (!p || !p.archivedAt) throw new Error("پروژه در سطل زباله یافت نشد.");
        const attCount = await tx.attachment.count({
          where: { entityType: "PROJECT", entityId: id },
        });
        const check = evaluatePurgeEligibility({
          tasks: p._count.tasks,
          scheduleEvents: p._count.scheduleEvents,
          equipment: p._count.equipment,
          invoices: p._count.invoices,
          attachments: attCount,
        });
        if (!check.canPurge) {
          throw new Error(`امکان حذف کامل نیست (${check.reason}).`);
        }
        await tx.project.delete({ where: { id } });
        await logActivity(tx, {
          actorId,
          entityType: "PROJECT",
          entityId: id,
          action: "PURGED",
          description: `حذف کامل پروژه: ${p.name} (${p.code})`,
        });
        return;
      }
      case "EMPLOYEE": {
        const e = await tx.employee.findUnique({
          where: { id },
          include: {
            adminUser: { select: { id: true } },
            _count: {
              select: {
                taskAssignments: true,
                eventAssignments: true,
                ledTeams: true,
              },
            },
          },
        });
        if (!e || !e.archivedAt) throw new Error("نیرو در سطل زباله یافت نشد.");
        const check = evaluatePurgeEligibility({
          taskAssignments: e._count.taskAssignments,
          eventAssignments: e._count.eventAssignments,
          ledTeams: e._count.ledTeams,
          hasAdminUser: Boolean(e.adminUser),
        });
        if (!check.canPurge) {
          throw new Error(`امکان حذف کامل نیست (${check.reason}).`);
        }
        await tx.employee.delete({ where: { id } });
        await logActivity(tx, {
          actorId,
          entityType: "EMPLOYEE",
          entityId: id,
          action: "PURGED",
          description: `حذف کامل نیرو: ${e.firstName} ${e.lastName}`,
        });
        return;
      }
      case "TEAM": {
        const tm = await tx.team.findUnique({
          where: { id },
          include: { _count: { select: { tasks: true, scheduleEvents: true } } },
        });
        if (!tm || !tm.archivedAt) throw new Error("تیم در سطل زباله یافت نشد.");
        const check = evaluatePurgeEligibility({
          tasks: tm._count.tasks,
          scheduleEvents: tm._count.scheduleEvents,
        });
        if (!check.canPurge) {
          throw new Error(`امکان حذف کامل نیست (${check.reason}).`);
        }
        await tx.team.delete({ where: { id } });
        await logActivity(tx, {
          actorId,
          entityType: "TEAM",
          entityId: id,
          action: "PURGED",
          description: `حذف کامل تیم: ${tm.name}`,
        });
        return;
      }
      case "TASK": {
        const t = await tx.task.findUnique({
          where: { id },
          include: {
            _count: { select: { equipment: true } },
          },
        });
        if (!t || !t.archivedAt) throw new Error("تسک در سطل زباله یافت نشد.");
        const attCount = await tx.attachment.count({
          where: { entityType: "TASK", entityId: id },
        });
        const check = evaluatePurgeEligibility({
          equipment: t._count.equipment,
          attachments: attCount,
        });
        if (!check.canPurge) {
          throw new Error(`امکان حذف کامل نیست (${check.reason}).`);
        }
        await tx.task.delete({ where: { id } });
        await logActivity(tx, {
          actorId,
          entityType: "TASK",
          entityId: id,
          action: "PURGED",
          description: `حذف کامل تسک: ${t.title}`,
        });
        return;
      }
      case "SCHEDULE_EVENT": {
        const ev = await tx.scheduleEvent.findUnique({ where: { id } });
        if (!ev || !ev.archivedAt) throw new Error("برنامه در سطل زباله یافت نشد.");
        const attCount = await tx.attachment.count({
          where: { entityType: "SCHEDULE_EVENT", entityId: id },
        });
        const check = evaluatePurgeEligibility({ attachments: attCount });
        if (!check.canPurge) {
          throw new Error(`امکان حذف کامل نیست (${check.reason}).`);
        }
        await tx.scheduleEvent.delete({ where: { id } });
        await logActivity(tx, {
          actorId,
          entityType: "SCHEDULE_EVENT",
          entityId: id,
          action: "PURGED",
          description: `حذف کامل برنامه: ${ev.title}`,
        });
        return;
      }
      case "EQUIPMENT": {
        const eq = await tx.equipment.findUnique({
          where: { id },
          include: { _count: { select: { movements: true } } },
        });
        if (!eq || !eq.archivedAt) throw new Error("تجهیز در سطل زباله یافت نشد.");
        const attCount = await tx.attachment.count({
          where: { entityType: "EQUIPMENT", entityId: id },
        });
        const check = evaluatePurgeEligibility({
          movements: eq._count.movements,
          attachments: attCount,
        });
        if (!check.canPurge) {
          throw new Error(`امکان حذف کامل نیست (${check.reason}).`);
        }
        await tx.equipment.delete({ where: { id } });
        await logActivity(tx, {
          actorId,
          entityType: "EQUIPMENT",
          entityId: id,
          action: "PURGED",
          description: `حذف کامل تجهیز: ${eq.name}`,
        });
        return;
      }
      case "INVOICE": {
        const inv = await tx.invoice.findUnique({ where: { id } });
        if (!inv || !inv.archivedAt) throw new Error("فاکتور در سطل زباله یافت نشد.");
        const attCount = await tx.attachment.count({
          where: { entityType: "INVOICE", entityId: id },
        });
        const check = evaluatePurgeEligibility({ attachments: attCount });
        if (!check.canPurge) {
          throw new Error(`امکان حذف کامل نیست (${check.reason}).`);
        }
        await tx.invoice.delete({ where: { id } });
        await logActivity(tx, {
          actorId,
          entityType: "INVOICE",
          entityId: id,
          action: "PURGED",
          description: `حذف کامل فاکتور: ${inv.invoiceNumber}`,
        });
      }
    }
  });
}
