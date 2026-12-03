"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import type { ActionState } from "@/modules/auth/actions";
import { requireAdmin } from "@/modules/auth/session";
import {
  archiveTask,
  createTask,
  moveTask,
  updateTask,
} from "./service";
import {
  moveTaskSchema,
  taskSchema,
  updateTaskStatusColumnSchema,
} from "./validators";

function parseTaskFormData(formData: FormData) {
  const assigneeIds = formData
    .getAll("assigneeIds")
    .map((v) => v.toString())
    .filter(Boolean);

  return taskSchema.safeParse({
    title: formData.get("title")?.toString() ?? "",
    description: formData.get("description")?.toString() ?? "",
    projectId: formData.get("projectId")?.toString() ?? "",
    teamId: formData.get("teamId")?.toString() || null,
    statusId: formData.get("statusId")?.toString() || undefined,
    priority: formData.get("priority")?.toString() ?? "MEDIUM",
    color: formData.get("color")?.toString() ?? "",
    location: formData.get("location")?.toString() ?? "",
    startDate: formData.get("startDate")?.toString() ?? "",
    deadline: formData.get("deadline")?.toString() ?? "",
    assigneeIds,
  });
}

export async function createTaskAction(
  _prevState: ActionState & { createdTaskId?: string },
  formData: FormData
): Promise<ActionState & { createdTaskId?: string }> {
  const session = await requireAdmin();
  const parsed = parseTaskFormData(formData);

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "اطلاعات تسک نامعتبر است." };
  }

  try {
    const task = await createTask(session.sub, parsed.data);
    revalidatePath("/tasks");
    revalidatePath("/daily");
    revalidatePath(`/projects/${parsed.data.projectId}`);
    revalidatePath("/");
    return { success: "تسک با موفقیت ثبت شد.", createdTaskId: task.id };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "خطا در ثبت تسک.",
    };
  }
}

export async function updateTaskAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const session = await requireAdmin();
  const id = formData.get("id")?.toString();
  if (!id) return { error: "شناسه تسک یافت نشد." };

  const parsed = parseTaskFormData(formData);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "اطلاعات تسک نامعتبر است." };
  }

  try {
    await updateTask(session.sub, id, parsed.data);
    revalidatePath("/tasks");
    revalidatePath(`/tasks/${id}`);
    revalidatePath("/daily");
    revalidatePath(`/projects/${parsed.data.projectId}`);
    revalidatePath("/");
    return { success: "تغییرات تسک ذخیره شد." };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "خطا در ویرایش تسک.",
    };
  }
}

export async function moveTaskAction(input: {
  taskId: string;
  targetStatusId: string;
  targetIndex: number;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await requireAdmin();
  const parsed = moveTaskSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "پارامترهای جابه‌جایی نامعتبر است." };
  }

  try {
    await moveTask(session.sub, parsed.data);
    revalidatePath("/tasks");
    revalidatePath(`/tasks/${parsed.data.taskId}`);
    revalidatePath("/daily");
    revalidatePath("/");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "خطا در جابه‌جایی کارت.",
    };
  }
}

export async function archiveTaskAction(
  id: string,
  redirectToBoard = false
): Promise<void> {
  const session = await requireAdmin();
  await archiveTask(session.sub, id);
  revalidatePath("/tasks");
  revalidatePath("/daily");
  revalidatePath("/calendar");
  revalidatePath("/capacity");
  revalidatePath("/settings");
  revalidatePath("/");
  if (redirectToList(redirectToBoard)) {
    redirect("/tasks");
  }
}

function redirectToList(flag: boolean) {
  return flag;
}

export async function updateTaskStatusColumnAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  await requireAdmin();
  const parsed = updateTaskStatusColumnSchema.safeParse({
    id: formData.get("id")?.toString() ?? "",
    name: formData.get("name")?.toString() ?? "",
    color: formData.get("color")?.toString() ?? "#64748b",
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "اطلاعات ستون نامعتبر است." };
  }

  await db.taskStatus.update({
    where: { id: parsed.data.id },
    data: { name: parsed.data.name, color: parsed.data.color },
  });

  revalidatePath("/tasks");
  revalidatePath("/settings");
  return { success: "ستون کانبان به‌روزرسانی شد." };
}
