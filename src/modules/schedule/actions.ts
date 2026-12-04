"use server";

import { revalidatePath } from "next/cache";
import type { ScheduleStatus } from "@prisma/client";
import { formatJalaliDate, formatTehranTime } from "@/lib/jalali";
import type { ActionState } from "@/modules/auth/actions";
import { requireAdmin } from "@/modules/auth/session";
import {
  archiveScheduleEvent,
  rescheduleEventHour,
  saveScheduleEvent,
  updateScheduleStatus,
} from "./service";
import { scheduleEventSchema } from "./validators";

export interface ScheduleConflictDTO {
  employeeId: string;
  employeeName: string;
  conflictingEventId: string;
  conflictingTitle: string;
  timeRange: string;
}

export interface ScheduleActionState extends ActionState {
  requiresOverride?: boolean;
  conflicts?: ScheduleConflictDTO[];
}

export async function saveScheduleEventAction(
  _prevState: ScheduleActionState,
  formData: FormData
): Promise<ScheduleActionState> {
  const session = await requireAdmin();
  const id = formData.get("id")?.toString() || undefined;
  const assigneeIds = formData
    .getAll("assigneeIds")
    .map((v) => v.toString())
    .filter(Boolean);

  const parsed = scheduleEventSchema.safeParse({
    title: formData.get("title")?.toString() ?? "",
    description: formData.get("description")?.toString() ?? "",
    projectId: formData.get("projectId")?.toString() || null,
    taskId: formData.get("taskId")?.toString() || null,
    teamId: formData.get("teamId")?.toString() || null,
    location: formData.get("location")?.toString() ?? "",
    eventDate: formData.get("eventDate")?.toString() ?? "",
    hasTime: formData.get("hasTime") !== "false",
    startTime: formData.get("startTime")?.toString() ?? "",
    endTime: formData.get("endTime")?.toString() ?? "",
    status: formData.get("status")?.toString() ?? "PLANNED",
    assigneeIds,
    confirmConflictOverride: formData.get("confirmConflictOverride") === "true",
    overrideConflictNote: formData.get("overrideConflictNote")?.toString() ?? "",
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "اطلاعات برنامه نامعتبر است." };
  }

  const res = await saveScheduleEvent(session.sub, parsed.data, id);
  if (!res.ok) {
    if (res.requiresOverride) {
      return {
        requiresOverride: true,
        error: "تداخل زمانی برای یک یا چند نفر شناسایی شد.",
        conflicts: res.conflicts.map((c) => ({
          employeeId: c.employeeId,
          employeeName: c.employeeName,
          conflictingEventId: c.conflictingEventId,
          conflictingTitle: c.conflictingTitle,
          timeRange: `${formatJalaliDate(c.startAt)} • ${formatTehranTime(c.startAt)} تا ${formatTehranTime(c.endAt)}`,
        })),
      };
    }
    return { error: res.error };
  }

  revalidatePath("/daily");
  revalidatePath("/calendar");
  revalidatePath("/tasks");
  revalidatePath("/");
  return { success: id ? "برنامه ویرایش شد." : "برنامه جدید ثبت شد." };
}

export async function rescheduleEventHourAction(input: {
  eventId: string;
  hour: number;
  confirmOverride?: boolean;
}): Promise<
  | { ok: true }
  | { ok: false; requiresOverride?: boolean; conflicts?: ScheduleConflictDTO[]; error: string }
> {
  const session = await requireAdmin();
  const res = await rescheduleEventHour(
    session.sub,
    input.eventId,
    input.hour,
    Boolean(input.confirmOverride)
  );

  if (!res.ok) {
    if (res.requiresOverride) {
      return {
        ok: false,
        requiresOverride: true,
        error: "تداخل زمانی در ساعت مقصد وجود دارد.",
        conflicts: res.conflicts.map((c) => ({
          employeeId: c.employeeId,
          employeeName: c.employeeName,
          conflictingEventId: c.conflictingEventId,
          conflictingTitle: c.conflictingTitle,
          timeRange: `${formatTehranTime(c.startAt)} تا ${formatTehranTime(c.endAt)}`,
        })),
      };
    }
    return { ok: false, error: res.error };
  }

  revalidatePath("/daily");
  revalidatePath("/calendar");
  return { ok: true };
}

export async function updateScheduleStatusAction(
  eventId: string,
  status: ScheduleStatus
): Promise<void> {
  const session = await requireAdmin();
  await updateScheduleStatus(session.sub, eventId, status);
  revalidatePath("/daily");
  revalidatePath("/calendar");
  revalidatePath("/tasks");
  revalidatePath("/capacity");
  revalidatePath("/");
}

export async function changeScheduleStatusAction(input: {
  eventId: string;
  status: ScheduleStatus;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await requireAdmin();
  try {
    await updateScheduleStatus(session.sub, input.eventId, input.status);
    revalidatePath("/daily");
    revalidatePath("/calendar");
    revalidatePath("/tasks");
    revalidatePath("/capacity");
    revalidatePath("/");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "خطا در تغییر وضعیت برنامه.",
    };
  }
}

export async function archiveScheduleEventAction(eventId: string): Promise<void> {
  const session = await requireAdmin();
  await archiveScheduleEvent(session.sub, eventId);
  revalidatePath("/daily");
  revalidatePath("/calendar");
  revalidatePath("/tasks");
  revalidatePath("/capacity");
  revalidatePath("/settings");
  revalidatePath("/");
}
