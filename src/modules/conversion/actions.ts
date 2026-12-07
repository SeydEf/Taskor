"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { formatJalaliDate, formatTehranTime } from "@/lib/jalali";
import type { ActionState } from "@/modules/auth/actions";
import { requireAdmin } from "@/modules/auth/session";
import type { ScheduleConflictDTO } from "@/modules/schedule/actions";
import {
  convertScheduleEventToTask,
  convertTaskToScheduleEvent,
} from "./service";
import {
  convertScheduleToTaskSchema,
  convertTaskToScheduleSchema,
} from "./validators";

export interface ConvertActionState extends ActionState {
  requiresOverride?: boolean;
  conflicts?: ScheduleConflictDTO[];
  targetId?: string;
  targetHref?: string;
}

function revalidateAllOperationPaths() {
  revalidatePath("/tasks");
  revalidatePath("/daily");
  revalidatePath("/calendar");
  revalidatePath("/capacity");
  revalidatePath("/projects");
  revalidatePath("/activity");
  revalidatePath("/");
}

export async function convertTaskToScheduleAction(
  _prevState: ConvertActionState,
  formData: FormData
): Promise<ConvertActionState> {
  const session = await requireAdmin();
  const assigneeIds = formData
    .getAll("assigneeIds")
    .map((v) => v.toString())
    .filter(Boolean);
  const parsed = convertTaskToScheduleSchema.safeParse({
    taskId: formData.get("taskId")?.toString() ?? "",
    eventDate: formData.get("eventDate")?.toString() ?? "",
    hasTime: formData.get("hasTime") !== "false",
    startTime: formData.get("startTime")?.toString() ?? "",
    endTime: formData.get("endTime")?.toString() ?? "",
    status: formData.get("status")?.toString() ?? "PLANNED",
    priority: formData.get("priority")?.toString() ?? "MEDIUM",
    color: formData.get("color")?.toString() ?? "",
    assigneeIds,
    confirmConflictOverride: formData.get("confirmConflictOverride") === "true",
    overrideConflictNote: formData.get("overrideConflictNote")?.toString() ?? "",
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "اطلاعات تبدیل نامعتبر است.",
    };
  }

  const res = await convertTaskToScheduleEvent(session.sub, parsed.data);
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

  revalidateAllOperationPaths();
  const targetHref = `/schedule/${res.eventId}`;
  if (formData.get("redirectOnSuccess") === "true") {
    redirect(targetHref);
  }

  return {
    success: "تسک با موفقیت به برنامه اجرایی تبدیل شد.",
    targetId: res.eventId,
    targetHref,
  };
}

export async function convertScheduleToTaskAction(
  _prevState: ConvertActionState,
  formData: FormData
): Promise<ConvertActionState> {
  const session = await requireAdmin();
  const assigneeIds = formData
    .getAll("assigneeIds")
    .map((v) => v.toString())
    .filter(Boolean);
  const parsed = convertScheduleToTaskSchema.safeParse({
    eventId: formData.get("eventId")?.toString() ?? "",
    projectId: formData.get("projectId")?.toString() ?? "",
    statusId: formData.get("statusId")?.toString() ?? "",
    priority: formData.get("priority")?.toString() ?? "MEDIUM",
    color: formData.get("color")?.toString() ?? "",
    assigneeIds,
    startDate: formData.get("startDate")?.toString() ?? "",
    deadline: formData.get("deadline")?.toString() ?? "",
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "اطلاعات تبدیل نامعتبر است.",
    };
  }

  const res = await convertScheduleEventToTask(session.sub, parsed.data);
  if (!res.ok) {
    return { error: res.error };
  }

  revalidateAllOperationPaths();
  const targetHref = `/tasks/${res.taskId}`;
  if (formData.get("redirectOnSuccess") === "true") {
    redirect(targetHref);
  }

  return {
    success: "برنامه اجرایی با موفقیت به تسک تبدیل شد.",
    targetId: res.taskId,
    targetHref,
  };
}
