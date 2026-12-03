import { randomBytes } from "crypto";
import type { EquipmentStatus, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { parseJalaliToUtc } from "@/lib/jalali";
import { EQUIPMENT_STATUS_LABELS } from "@/lib/labels";
import { logActivity } from "@/modules/activity/service";
import type { EquipmentInput, EquipmentMovementInput } from "./validators";

export interface ListEquipmentParams {
  search?: string;
  status?: EquipmentStatus | "ALL";
  category?: string;
  projectId?: string;
  sortBy?: "receivedAt" | "name" | "status" | "trackingCode";
  sortDir?: "asc" | "desc";
  page?: number;
  pageSize?: number;
}

export function generateTrackingCode(): string {
  const suffix = randomBytes(3).toString("hex").toUpperCase();
  return `EQ-${suffix}`;
}

export async function listEquipment({
  search = "",
  status = "ALL",
  category = "",
  projectId = "",
  sortBy = "receivedAt",
  sortDir = "desc",
  page = 1,
  pageSize = 15,
}: ListEquipmentParams = {}) {
  const where: Prisma.EquipmentWhereInput = {
    archivedAt: null,
    ...(status !== "ALL" ? { status } : {}),
    ...(category ? { category } : {}),
    ...(projectId ? { projectId } : {}),
    ...(search
      ? {
          OR: [
            { trackingCode: { contains: search, mode: "insensitive" } },
            { name: { contains: search, mode: "insensitive" } },
            { brand: { contains: search, mode: "insensitive" } },
            { model: { contains: search, mode: "insensitive" } },
            { serialNumber: { contains: search, mode: "insensitive" } },
            { deliveredBy: { contains: search, mode: "insensitive" } },
            { storageLocation: { contains: search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const orderBy: Prisma.EquipmentOrderByWithRelationInput = {
    [sortBy]: sortDir,
  };

  const safePage = Math.max(1, page);
  const [items, total, distinctCategories] = await Promise.all([
    db.equipment.findMany({
      where,
      orderBy,
      skip: (safePage - 1) * pageSize,
      take: pageSize,
      include: {
        project: { select: { id: true, code: true, name: true } },
        task: { select: { id: true, title: true } },
        _count: { select: { movements: true } },
      },
    }),
    db.equipment.count({ where }),
    db.equipment.findMany({
      where: { archivedAt: null, category: { not: null } },
      distinct: ["category"],
      select: { category: true },
      orderBy: { category: "asc" },
    }),
  ]);

  return {
    items,
    total,
    page: safePage,
    pageSize,
    categories: distinctCategories
      .map((c) => c.category)
      .filter((c): c is string => Boolean(c)),
  };
}

export async function getEquipmentDetail(id: string) {
  const equipment = await db.equipment.findFirst({
    where: { id, archivedAt: null },
    include: {
      project: { select: { id: true, code: true, name: true } },
      task: { select: { id: true, title: true } },
      movements: { orderBy: { createdAt: "desc" } },
    },
  });

  if (!equipment) return null;

  const [attachments, activities] = await Promise.all([
    db.attachment.findMany({
      where: { entityType: "EQUIPMENT", entityId: id },
      orderBy: { createdAt: "desc" },
    }),
    db.activityLog.findMany({
      where: { entityType: "EQUIPMENT", entityId: id },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { actor: { select: { fullName: true } } },
    }),
  ]);

  return { equipment, attachments, activities };
}

export async function createEquipment(actorId: string, input: EquipmentInput) {
  const trackingCode = input.trackingCode || generateTrackingCode();
  const receivedAt = input.receivedAt
    ? (parseJalaliToUtc(input.receivedAt, "12:00") ?? new Date())
    : new Date();

  return db.$transaction(async (tx) => {
    const duplicate = await tx.equipment.findUnique({
      where: { trackingCode },
      select: { id: true },
    });
    if (duplicate) {
      throw new Error("کد رهگیری تکراری است.");
    }

    const eq = await tx.equipment.create({
      data: {
        trackingCode,
        name: input.name,
        category: input.category || null,
        brand: input.brand || null,
        model: input.model || null,
        serialNumber: input.serialNumber || null,
        quantity: input.quantity,
        appearanceCondition: input.appearanceCondition || null,
        deliveredBy: input.deliveredBy || null,
        receivedBy: input.receivedBy || null,
        receivedAt,
        storageLocation: input.storageLocation || null,
        faultDescription: input.faultDescription || null,
        status: input.status,
        projectId: input.projectId || null,
        taskId: input.taskId || null,
      },
    });

    await tx.equipmentMovement.create({
      data: {
        equipmentId: eq.id,
        movementType: "ورود تجهیز",
        toStatus: eq.status,
        toLocation: eq.storageLocation,
        handoverPerson: eq.deliveredBy,
        notes: eq.faultDescription || "ثبت اولیه در سامانه",
      },
    });

    await logActivity(tx, {
      actorId,
      entityType: "EQUIPMENT",
      entityId: eq.id,
      action: "CREATED",
      description: `ثبت تجهیز جدید: ${eq.name} (${eq.trackingCode})`,
      newData: {
        trackingCode: eq.trackingCode,
        name: eq.name,
        serialNumber: eq.serialNumber,
        status: eq.status,
      },
    });

    return eq;
  });
}

export async function updateEquipment(
  actorId: string,
  id: string,
  input: EquipmentInput
) {
  const receivedAt = input.receivedAt
    ? (parseJalaliToUtc(input.receivedAt, "12:00") ?? new Date())
    : undefined;

  return db.$transaction(async (tx) => {
    const existing = await tx.equipment.findUnique({ where: { id } });
    if (!existing || existing.archivedAt) {
      throw new Error("تجهیز مورد نظر یافت نشد.");
    }

    const nextCode = input.trackingCode || existing.trackingCode;
    if (nextCode !== existing.trackingCode) {
      const dup = await tx.equipment.findUnique({
        where: { trackingCode: nextCode },
        select: { id: true },
      });
      if (dup) throw new Error("کد رهگیری تکراری است.");
    }

    const updated = await tx.equipment.update({
      where: { id },
      data: {
        trackingCode: nextCode,
        name: input.name,
        category: input.category || null,
        brand: input.brand || null,
        model: input.model || null,
        serialNumber: input.serialNumber || null,
        quantity: input.quantity,
        appearanceCondition: input.appearanceCondition || null,
        deliveredBy: input.deliveredBy || null,
        receivedBy: input.receivedBy || null,
        ...(receivedAt ? { receivedAt } : {}),
        storageLocation: input.storageLocation || null,
        faultDescription: input.faultDescription || null,
        status: input.status,
        projectId: input.projectId || null,
        taskId: input.taskId || null,
      },
    });

    const statusChanged = existing.status !== updated.status;
    const locationChanged =
      (existing.storageLocation ?? "") !== (updated.storageLocation ?? "");

    if (statusChanged || locationChanged) {
      await tx.equipmentMovement.create({
        data: {
          equipmentId: updated.id,
          movementType: statusChanged ? "تغییر وضعیت" : "انتقال محل",
          fromStatus: existing.status,
          toStatus: updated.status,
          fromLocation: existing.storageLocation,
          toLocation: updated.storageLocation,
          notes: "به‌روزرسانی اطلاعات تجهیز",
        },
      });
    }

    await logActivity(tx, {
      actorId,
      entityType: "EQUIPMENT",
      entityId: updated.id,
      action: statusChanged ? "STATUS_CHANGED" : "UPDATED",
      description: statusChanged
        ? `تغییر وضعیت تجهیز «${updated.name}» به «${EQUIPMENT_STATUS_LABELS[updated.status].label}»`
        : `ویرایش تجهیز: ${updated.name} (${updated.trackingCode})`,
      oldData: {
        status: existing.status,
        storageLocation: existing.storageLocation,
      },
      newData: {
        status: updated.status,
        storageLocation: updated.storageLocation,
      },
    });

    return updated;
  });
}

export async function recordEquipmentMovement(
  actorId: string,
  input: EquipmentMovementInput
) {
  return db.$transaction(async (tx) => {
    const existing = await tx.equipment.findUnique({
      where: { id: input.equipmentId },
    });
    if (!existing || existing.archivedAt) {
      throw new Error("تجهیز یافت نشد.");
    }

    const nextStatus = input.toStatus ?? existing.status;
    const nextLocation =
      input.toLocation !== "" ? input.toLocation : existing.storageLocation;

    const movement = await tx.equipmentMovement.create({
      data: {
        equipmentId: existing.id,
        movementType: input.movementType,
        fromStatus: existing.status,
        toStatus: nextStatus,
        fromLocation: existing.storageLocation,
        toLocation: nextLocation,
        handoverPerson: input.handoverPerson || null,
        notes: input.notes || null,
      },
    });

    await tx.equipment.update({
      where: { id: existing.id },
      data: {
        status: nextStatus,
        storageLocation: nextLocation,
      },
    });

    await logActivity(tx, {
      actorId,
      entityType: "EQUIPMENT",
      entityId: existing.id,
      action: "MOVEMENT_RECORDED",
      description: `${input.movementType} تجهیز «${existing.name}» (${EQUIPMENT_STATUS_LABELS[nextStatus].label})`,
      oldData: {
        status: existing.status,
        storageLocation: existing.storageLocation,
      },
      newData: {
        status: nextStatus,
        storageLocation: nextLocation,
        handoverPerson: input.handoverPerson || null,
      },
    });

    return movement;
  });
}

export async function archiveEquipment(actorId: string, id: string) {
  return db.$transaction(async (tx) => {
    const existing = await tx.equipment.findUnique({ where: { id } });
    if (!existing || existing.archivedAt) {
      throw new Error("تجهیز یافت نشد.");
    }

    const updated = await tx.equipment.update({
      where: { id },
      data: { archivedAt: new Date() },
    });

    await logActivity(tx, {
      actorId,
      entityType: "EQUIPMENT",
      entityId: updated.id,
      action: "DELETED",
      description: `حذف تجهیز: ${updated.name} (${updated.trackingCode})`,
    });

    return updated;
  });
}
