import { headers } from "next/headers";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { db } from "@/lib/db";
import {
  formatJalaliAscii,
  formatJalaliDate,
  formatJalaliDateTime,
} from "@/lib/jalali";
import { getEquipmentDetail } from "@/modules/equipment/service";
import { EquipmentDetailWorkspace } from "./EquipmentDetailWorkspace";

export const dynamic = "force-dynamic";

export default async function EquipmentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const detail = await getEquipmentDetail(id);
  if (!detail) notFound();

  const [reqHeaders, projects, tasks, distinctCategories] = await Promise.all([
    headers(),
    db.project.findMany({
      where: { archivedAt: null, status: { not: "ARCHIVED" } },
      orderBy: { createdAt: "desc" },
      select: { id: true, code: true, name: true },
    }),
    db.task.findMany({
      where: { archivedAt: null },
      orderBy: { createdAt: "desc" },
      take: 60,
      select: { id: true, title: true },
    }),
    db.equipment.findMany({
      where: { archivedAt: null, category: { not: null } },
      distinct: ["category"],
      select: { category: true },
    }),
  ]);

  const host = reqHeaders.get("host");
  const proto = reqHeaders.get("x-forwarded-proto") || "http";
  const targetUrl = host ? `${proto}://${host}/equipment/${id}` : `/equipment/${id}`;
  const qrSvg = await QRCode.toString(targetUrl, {
    type: "svg",
    margin: 1,
  });

  const { equipment, attachments, activities } = detail;

  return (
    <EquipmentDetailWorkspace
      equipment={{
        id: equipment.id,
        trackingCode: equipment.trackingCode,
        name: equipment.name,
        category: equipment.category,
        brand: equipment.brand,
        model: equipment.model,
        serialNumber: equipment.serialNumber,
        quantity: equipment.quantity,
        appearanceCondition: equipment.appearanceCondition,
        deliveredBy: equipment.deliveredBy,
        receivedBy: equipment.receivedBy,
        receivedAtJalali: formatJalaliAscii(equipment.receivedAt),
        receivedAtLabel: formatJalaliDate(equipment.receivedAt),
        storageLocation: equipment.storageLocation,
        faultDescription: equipment.faultDescription,
        status: equipment.status,
        projectId: equipment.projectId,
        projectLabel: equipment.project
          ? `${equipment.project.name} (${equipment.project.code})`
          : null,
        taskId: equipment.taskId,
        taskTitle: equipment.task?.title ?? null,
      }}
      qrSvg={qrSvg}
      movements={equipment.movements.map((m) => ({
        id: m.id,
        movementType: m.movementType,
        fromStatus: m.fromStatus,
        toStatus: m.toStatus,
        fromLocation: m.fromLocation,
        toLocation: m.toLocation,
        deliveredBy: m.deliveredBy,
        handoverPerson: m.handoverPerson,
        notes: m.notes,
        createdAtLabel: formatJalaliDateTime(m.createdAt),
      }))}
      attachments={attachments}
      activities={activities}
      projects={projects.map((p) => ({
        id: p.id,
        label: `${p.name} (${p.code})`,
      }))}
      tasks={tasks.map((t) => ({ id: t.id, label: t.title }))}
      categories={distinctCategories
        .map((c) => c.category)
        .filter((c): c is string => Boolean(c))}
      todayJalali={formatJalaliAscii(new Date())}
    />
  );
}
