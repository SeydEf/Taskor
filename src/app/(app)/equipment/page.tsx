import { headers } from "next/headers";
import QRCode from "qrcode";
import type { EquipmentStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { formatJalaliAscii, formatJalaliDate } from "@/lib/jalali";
import { listEquipment } from "@/modules/equipment/service";
import { EQUIPMENT_STATUS_VALUES } from "@/modules/equipment/validators";
import { EquipmentWorkspace } from "./EquipmentWorkspace";

export const dynamic = "force-dynamic";

const VALID_STATUSES = new Set<EquipmentStatus>(EQUIPMENT_STATUS_VALUES);
const VALID_SORT_BY = new Set(["receivedAt", "name", "status", "trackingCode"]);

export default async function EquipmentPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    status?: string;
    category?: string;
    projectId?: string;
    sortBy?: string;
    sortDir?: string;
    page?: string;
  }>;
}) {
  const params = await searchParams;
  const status =
    params.status && VALID_STATUSES.has(params.status as EquipmentStatus)
      ? (params.status as EquipmentStatus)
      : "ALL";
  const sortBy =
    params.sortBy && VALID_SORT_BY.has(params.sortBy)
      ? (params.sortBy as "receivedAt" | "name" | "status" | "trackingCode")
      : "receivedAt";
  const sortDir = params.sortDir === "asc" ? "asc" : "desc";
  const page = Math.max(1, Number(params.page) || 1);

  const [reqHeaders, res, projects, tasks] = await Promise.all([
    headers(),
    listEquipment({
      search: params.q?.trim() ?? "",
      status,
      category: params.category || "",
      projectId: params.projectId || "",
      sortBy,
      sortDir,
      page,
      pageSize: 15,
    }),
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
  ]);

  const host = reqHeaders.get("host");
  const proto = reqHeaders.get("x-forwarded-proto") || "http";
  const qrSvgs = await Promise.all(
    res.items.map((eq) => {
      const targetUrl = host
        ? `${proto}://${host}/equipment/${eq.id}`
        : `/equipment/${eq.id}`;
      return QRCode.toString(targetUrl, {
        type: "svg",
        margin: 1,
      });
    })
  );

  return (
    <EquipmentWorkspace
      items={res.items.map((eq, idx) => ({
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
        receivedAtLabel: formatJalaliDate(eq.receivedAt),
        storageLocation: eq.storageLocation,
        faultDescription: eq.faultDescription,
        status: eq.status,
        projectId: eq.projectId,
        projectLabel: eq.project ? `${eq.project.name} (${eq.project.code})` : null,
        taskId: eq.taskId,
        taskTitle: eq.task?.title ?? null,
        movementsCount: eq._count.movements,
        qrSvg: qrSvgs[idx],
      }))}
      total={res.total}
      allCount={res.allCount}
      statusCounts={res.statusCounts}
      page={res.page}
      pageSize={res.pageSize}
      projects={projects.map((p) => ({
        id: p.id,
        label: `${p.name} (${p.code})`,
      }))}
      tasks={tasks.map((t) => ({ id: t.id, label: t.title }))}
      categories={res.categories}
      todayJalali={formatJalaliAscii(new Date())}
      filters={{
        q: params.q ?? "",
        status,
        category: params.category ?? "",
        projectId: params.projectId ?? "",
        sortBy,
        sortDir,
      }}
    />
  );
}
