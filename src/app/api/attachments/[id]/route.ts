import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { deleteLocalFile, readLocalFile } from "@/lib/storage";
import { logActivity } from "@/modules/activity/service";
import { getSession } from "@/modules/auth/session";

const INLINE_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") {
    return NextResponse.json({ error: "احراز هویت الزامی است." }, { status: 401 });
  }

  const { id } = await params;
  const attachment = await db.attachment.findUnique({ where: { id } });
  if (!attachment) {
    return NextResponse.json({ error: "فایل یافت نشد." }, { status: 404 });
  }

  try {
    const buffer = await readLocalFile(attachment.storageKey);
    const disposition = INLINE_MIMES.has(attachment.mimeType)
      ? "inline"
      : "attachment";
    const encodedName = encodeURIComponent(attachment.fileName);

    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": attachment.mimeType,
        "Content-Length": String(buffer.byteLength),
        "Content-Disposition": `${disposition}; filename*=UTF-8''${encodedName}`,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json({ error: "فایل روی دیسک یافت نشد." }, { status: 404 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") {
    return NextResponse.json({ error: "احراز هویت الزامی است." }, { status: 401 });
  }

  const { id } = await params;
  const existing = await db.attachment.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "فایل یافت نشد." }, { status: 404 });
  }

  await db.$transaction(async (tx) => {
    await tx.attachment.delete({ where: { id } });
    await logActivity(tx, {
      actorId: session.sub,
      entityType: existing.entityType,
      entityId: existing.entityId,
      action: "ATTACHMENT_DELETED",
      description: `حذف فایل پیوست: ${existing.fileName}`,
      oldData: { fileName: existing.fileName },
    });
  });

  await deleteLocalFile(existing.storageKey);
  return NextResponse.json({ ok: true });
}
