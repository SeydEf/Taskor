import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { previewEmployeesCapacityForSlot } from "@/modules/capacity/service";
import { getSession } from "@/modules/auth/session";

const querySchema = z.object({
  date: z.string().min(1),
  startTime: z.string().optional(),
  endTime: z.string().optional(),
  excludeEventId: z.string().uuid().optional(),
  employeeIds: z.array(z.string().uuid()).max(50),
});

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") {
    return NextResponse.json({ error: "احراز هویت الزامی است." }, { status: 401 });
  }

  const sp = request.nextUrl.searchParams;
  const rawIds = (sp.get("employeeIds") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const parsed = querySchema.safeParse({
    date: sp.get("date") ?? "",
    startTime: sp.get("startTime") || undefined,
    endTime: sp.get("endTime") || undefined,
    excludeEventId: sp.get("excludeEventId") || undefined,
    employeeIds: rawIds,
  });

  if (!parsed.success) {
    return NextResponse.json({ items: [] });
  }

  const items = await previewEmployeesCapacityForSlot({
    dateJalali: parsed.data.date,
    startTime: parsed.data.startTime,
    endTime: parsed.data.endTime,
    excludeEventId: parsed.data.excludeEventId,
    employeeIds: parsed.data.employeeIds,
  });

  return NextResponse.json({ items });
}
