import { randomBytes } from "crypto";
import type { Equipment, EquipmentStatus, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { formatJalaliAscii, parseJalaliToUtc } from "@/lib/jalali";
import { EQUIPMENT_STATUS_LABELS } from "@/lib/labels";
import { logActivity } from "@/modules/activity/service";
import type {
  EquipmentBatchItemInput,
  EquipmentInput,
  EquipmentMovementInput,
  EquipmentUnitInput,
} from "./validators";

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

function buildEquipmentSnapshot(eq: Equipment) {
  return {
    id: eq.id,
    trackingCode: eq.trackingCode,
    name: eq.name,
    category: eq.category,
    brand: eq.brand,
    model: eq.model,
    serialNumber: eq.serialNumber,
    quantity: eq.quantity,
    appearanceCondition: eq.appearanceCondition,
    deliveredBy: eq.deliveredBy,
    receivedBy: eq.receivedBy,
    receivedAtJalali: formatJalaliAscii(eq.receivedAt),
    storageLocation: eq.storageLocation,
    faultDescription: eq.faultDescription,
    status: eq.status,
    projectId: eq.projectId,
    taskId: eq.taskId,
  };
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
  const baseWhere: Prisma.EquipmentWhereInput = {
    archivedAt: null,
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

  const where: Prisma.EquipmentWhereInput = {
    ...baseWhere,
    ...(status !== "ALL" ? { status } : {}),
  };

  const orderBy: Prisma.EquipmentOrderByWithRelationInput = {
    [sortBy]: sortDir,
  };

  const safePage = Math.max(1, page);
  const [items, total, distinctCategories, groupedStatuses] = await Promise.all([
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
    db.equipment.groupBy({
      by: ["status"],
      where: baseWhere,
      _count: { _all: true },
    }),
  ]);

  const statusCounts: Record<EquipmentStatus, number> = {
    REGISTERED: 0,
    PENDING_INSPECTION: 0,
    IN_REPAIR: 0,
    WAITING_PARTS: 0,
    READY_FOR_DELIVERY: 0,
    DELIVERED: 0,
    RETURNED: 0,
    CANCELLED: 0,
  };
  let allCount = 0;
  for (const row of groupedStatuses) {
    statusCounts[row.status] = row._count._all;
    allCount += row._count._all;
  }

  return {
    items,
    total,
    allCount,
    statusCounts,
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

export function expandEquipmentBatchInputs(
  items: EquipmentBatchItemInput[]
): EquipmentInput[] {
  const totalRecords = items.reduce(
    (sum, item) => sum + (item.isBulk ? 1 : item.units.length),
    0
  );

  return items.flatMap((item) => {
    const shared = {
      trackingCode: totalRecords === 1 ? item.trackingCode : "",
      name: item.name,
      category: item.category,
      brand: item.brand,
      model: item.model,
      appearanceCondition: item.appearanceCondition,
      faultDescription: item.faultDescription,
      projectId: item.projectId,
      taskId: item.taskId,
    };

    if (item.isBulk) {
      return [{ ...shared, ...item.units[0], quantity: item.quantity }];
    }

    return item.units.map((unit) => ({ ...shared, ...unit, quantity: 1 }));
  });
}

async function resolveUniqueTrackingCode(
  tx: Prisma.TransactionClient,
  requestedCode?: string
): Promise<string> {
  if (requestedCode) {
    const duplicate = await tx.equipment.findUnique({
      where: { trackingCode: requestedCode },
      select: { id: true },
    });
    if (duplicate) {
      throw new Error("کد رهگیری تکراری است.");
    }
    return requestedCode;
  }

  for (let attempt = 0; attempt < 5; attempt++) {
    const candidate = generateTrackingCode();
    const duplicate = await tx.equipment.findUnique({
      where: { trackingCode: candidate },
      select: { id: true },
    });
    if (!duplicate) return candidate;
  }
  throw new Error("خطا در تولید کد رهگیری یکتا.");
}

async function insertEquipmentInTx(
  tx: Prisma.TransactionClient,
  actorId: string,
  input: EquipmentInput
) {
  const trackingCode = await resolveUniqueTrackingCode(tx, input.trackingCode);
  const receivedAt = input.receivedAt
    ? (parseJalaliToUtc(input.receivedAt, "12:00") ?? new Date())
    : new Date();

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
      deliveredBy: eq.deliveredBy,
      handoverPerson: eq.receivedBy,
      notes: eq.faultDescription || "ثبت اولیه در سامانه",
    },
  });

  await logActivity(tx, {
    actorId,
    entityType: "EQUIPMENT",
    entityId: eq.id,
    action: "CREATED",
    description: `ثبت تجهیز جدید: ${eq.name} (${eq.trackingCode})`,
    newData: buildEquipmentSnapshot(eq),
  });

  return eq;
}

export async function createEquipment(actorId: string, input: EquipmentInput) {
  return db.$transaction((tx) => insertEquipmentInTx(tx, actorId, input));
}

export async function createEquipmentBatch(
  actorId: string,
  items: EquipmentBatchItemInput[]
) {
  const expanded = expandEquipmentBatchInputs(items);
  return db.$transaction(async (tx) => {
    const created = [];
    for (const input of expanded) {
      created.push(await insertEquipmentInTx(tx, actorId, input));
    }
    return created;
  });
}

export async function updateEquipment(
  actorId: string,
  id: string,
  input: EquipmentInput,
  extraUnits: EquipmentUnitInput[] = []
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

    // When expanding into separate unit records, keep existing record's quantity unchanged.
    const nextQuantity =
      extraUnits.length > 0 ? existing.quantity : input.quantity;

    const updated = await tx.equipment.update({
      where: { id },
      data: {
        trackingCode: nextCode,
        name: input.name,
        category: input.category || null,
        brand: input.brand || null,
        model: input.model || null,
        serialNumber: input.serialNumber || null,
        quantity: nextQuantity,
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
      oldData: buildEquipmentSnapshot(existing),
      newData: buildEquipmentSnapshot(updated),
    });

    const createdExtras = [];
    for (const unit of extraUnits) {
      createdExtras.push(
        await insertEquipmentInTx(tx, actorId, {
          trackingCode: "",
          name: input.name,
          category: input.category,
          brand: input.brand,
          model: input.model,
          appearanceCondition: input.appearanceCondition,
          faultDescription: input.faultDescription,
          projectId: input.projectId,
          taskId: input.taskId,
          ...unit,
          quantity: 1,
        })
      );
    }

    return { updated, createdExtras };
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
    const nextDeliveredBy =
      input.deliveredBy !== "" ? input.deliveredBy : existing.deliveredBy;
    const nextReceivedBy =
      input.handoverPerson !== "" ? input.handoverPerson : existing.receivedBy;

    const movement = await tx.equipmentMovement.create({
      data: {
        equipmentId: existing.id,
        movementType: input.movementType,
        fromStatus: existing.status,
        toStatus: nextStatus,
        fromLocation: existing.storageLocation,
        toLocation: nextLocation,
        deliveredBy: input.deliveredBy || null,
        handoverPerson: input.handoverPerson || null,
        notes: input.notes || null,
      },
    });

    const updated = await tx.equipment.update({
      where: { id: existing.id },
      data: {
        status: nextStatus,
        storageLocation: nextLocation,
        deliveredBy: nextDeliveredBy,
        receivedBy: nextReceivedBy,
      },
    });

    await logActivity(tx, {
      actorId,
      entityType: "EQUIPMENT",
      entityId: existing.id,
      action: "MOVEMENT_RECORDED",
      description: `${input.movementType} تجهیز «${existing.name}» (${EQUIPMENT_STATUS_LABELS[nextStatus].label})`,
      oldData: buildEquipmentSnapshot(existing),
      newData: buildEquipmentSnapshot(updated),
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
      oldData: buildEquipmentSnapshot(existing),
    });

    return updated;
  });
}
