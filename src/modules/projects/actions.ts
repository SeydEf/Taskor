"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/modules/auth/session";
import type { ActionState } from "@/modules/auth/actions";
import { archiveProject, createProject, updateProject } from "./service";
import { projectSchema } from "./validators";

export async function saveProjectAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const session = await requireAdmin();
  const id = formData.get("id")?.toString() || undefined;

  const parsed = projectSchema.safeParse({
    code: formData.get("code")?.toString() ?? "",
    name: formData.get("name")?.toString() ?? "",
    clientName: formData.get("clientName")?.toString() ?? "",
    projectType: formData.get("projectType")?.toString() ?? "",
    address: formData.get("address")?.toString() ?? "",
    description: formData.get("description")?.toString() ?? "",
    startDate: formData.get("startDate")?.toString() ?? "",
    expectedEndDate: formData.get("expectedEndDate")?.toString() ?? "",
    actualEndDate: formData.get("actualEndDate")?.toString() ?? "",
    status: formData.get("status")?.toString() ?? "PLANNED",
    priority: formData.get("priority")?.toString() ?? "MEDIUM",
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "اطلاعات پروژه نامعتبر است." };
  }

  try {
    if (id) {
      await updateProject(session.sub, id, parsed.data);
      revalidatePath(`/projects/${id}`);
    } else {
      await createProject(session.sub, parsed.data);
    }
    revalidatePath("/projects");
    revalidatePath("/");
    return { success: id ? "پروژه ویرایش شد." : "پروژه جدید ثبت شد." };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "خطا در ذخیره پروژه.",
    };
  }
}

export async function archiveProjectAction(
  id: string,
  redirectToList = false
): Promise<void> {
  const session = await requireAdmin();
  await archiveProject(session.sub, id);
  revalidatePath("/projects");
  revalidatePath(`/projects/${id}`);
  revalidatePath("/tasks");
  revalidatePath("/daily");
  revalidatePath("/calendar");
  revalidatePath("/capacity");
  revalidatePath("/settings");
  revalidatePath("/");
  if (redirectToList) {
    redirect("/projects");
  }
}
