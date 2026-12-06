import type { EntityType } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import {
  deleteLocalFile,
  saveLocalFile,
  validateUploadFile,
} from "@/lib/storage";
import { logActivity } from "@/modules/activity/service";
import { getSession } from "@/modules/auth/session";

const uploadMetaSchema = z.object({
  entityType: z.enum(["PROJECT", "TASK", "SCHEDULE_EVENT", "EQUIPMENT", "INVOICE"]),
  entityId: z.string().uuid(),
});

async function entityExists(
  entityType: EntityType,
  entityId: string
): Promise<boolean> {
  switch (entityType) {
    case "PROJECT":
      return Boolean(
        await db.project.findFirst({
          where: { id: entityId, archivedAt: null },
          select: { id: true },
        })
      );
    case "TASK":
      return Boolean(
        await db.task.findFirst({
          where: { id: entityId, archivedAt: null },
          select: { id: true },
        })
      );
    case "SCHEDULE_EVENT":
      return Boolean(
        await db.scheduleEvent.findFirst({
          where: { id: entityId, archivedAt: null },
          select: { id: true },
        })
      );
    case "EQUIPMENT":
      return Boolean(
        await db.equipment.findFirst({
          where: { id: entityId, archivedAt: null },
          select: { id: true },
        })
      );
    case "INVOICE":
      return Boolean(
        await db.invoice.findFirst({
          where: { id: entityId, archivedAt: null },
          select: { id: true },
        })
      );
    default:
      return false;
  }
}

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") {
    return NextResponse.json({ error: "احراز هویت الزامی است." }, { status: 401 });
  }

  const formData = await request.formData();
  const file = formData.get("file");
  const meta = uploadMetaSchema.safeParse({
    entityType: formData.get("entityType"),
    entityId: formData.get("entityId"),
  });

  if (!meta.success) {
    return NextResponse.json({ error: "شناسه موجودیت نامعتبر است." }, { status: 400 });
  }

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "فایل ارسال نشده است." }, { status: 400 });
  }

  const validation = validateUploadFile({
    name: file.name,
    size: file.size,
    type: file.type,
  });
  if (!validation.ok) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  const exists = await entityExists(meta.data.entityType, meta.data.entityId);
  if (!exists) {
    return NextResponse.json({ error: "مورد هدف یافت نشد." }, { status: 404 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const storageKey = await saveLocalFile(buffer, file.name);

  try {
    const attachment = await db.$transaction(async (tx) => {
      const created = await tx.attachment.create({
        data: {
          entityType: meta.data.entityType,
          entityId: meta.data.entityId,
          fileName: file.name,
          storageKey,
          mimeType: file.type,
          sizeBytes: file.size,
        },
      });

      await logActivity(tx, {
        actorId: session.sub,
        entityType: meta.data.entityType,
        entityId: meta.data.entityId,
        action: "ATTACHMENT_ADDED",
        description: `افزودن فایل پیوست: ${file.name}`,
        newData: { fileName: file.name, sizeBytes: file.size },
      });

      return created;
    });

    return NextResponse.json({ attachment }, { status: 201 });
  } catch {
    await deleteLocalFile(storageKey);
    return NextResponse.json({ error: "خطا در ذخیره فایل پیوست." }, { status: 500 });
  }
}
