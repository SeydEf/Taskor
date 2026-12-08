import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/modules/auth/session";
import {
  getDashboardData,
  type DashboardRange,
} from "@/modules/reports/dashboard";

const querySchema = z.object({
  range: z.enum(["7d", "30d", "90d"]).default("30d"),
  projectId: z.string().uuid().optional(),
});

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") {
    return NextResponse.json(
      { error: "احراز هویت الزامی است." },
      { status: 401 }
    );
  }

  const sp = request.nextUrl.searchParams;
  const parsed = querySchema.safeParse({
    range: sp.get("range") || "30d",
    projectId: sp.get("projectId") || undefined,
  });

  const range: DashboardRange = parsed.success ? parsed.data.range : "30d";
  const projectId = parsed.success ? (parsed.data.projectId ?? null) : null;

  const data = await getDashboardData({ range, projectId });
  return NextResponse.json(data);
}
