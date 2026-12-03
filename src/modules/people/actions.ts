"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/modules/auth/session";
import type { ActionState } from "@/modules/auth/actions";
import {
  archiveEmployee,
  archiveTeam,
  createEmployee,
  createTeam,
  toggleEmployeeActive,
  updateEmployee,
  updateTeam,
} from "./service";
import { employeeSchema, teamSchema } from "./validators";

export async function saveEmployeeAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const session = await requireAdmin();
  const id = formData.get("id")?.toString() || undefined;
  const workingDays = formData
    .getAll("workingDays")
    .map((v) => Number(v))
    .filter((n) => Number.isInteger(n));

  const parsed = employeeSchema.safeParse({
    firstName: formData.get("firstName")?.toString() ?? "",
    lastName: formData.get("lastName")?.toString() ?? "",
    phone: formData.get("phone")?.toString() ?? "",
    jobTitle: formData.get("jobTitle")?.toString() ?? "",
    notes: formData.get("notes")?.toString() ?? "",
    isActive: formData.get("isActive") !== "false",
    workingDays,
    workStart: formData.get("workStart")?.toString() ?? "08:00",
    workEnd: formData.get("workEnd")?.toString() ?? "17:00",
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "اطلاعات نامعتبر است." };
  }

  try {
    if (id) {
      await updateEmployee(session.sub, id, parsed.data);
    } else {
      await createEmployee(session.sub, parsed.data);
    }
    revalidatePath("/team");
    revalidatePath("/");
    return { success: id ? "اطلاعات نیرو ویرایش شد." : "نیروی جدید ثبت شد." };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "خطا در ذخیره اطلاعات نیرو.",
    };
  }
}

export async function toggleEmployeeActiveAction(id: string): Promise<void> {
  const session = await requireAdmin();
  await toggleEmployeeActive(session.sub, id);
  revalidatePath("/team");
  revalidatePath("/");
}

export async function archiveEmployeeAction(id: string): Promise<void> {
  const session = await requireAdmin();
  await archiveEmployee(session.sub, id);
  revalidatePath("/team");
  revalidatePath("/capacity");
  revalidatePath("/settings");
  revalidatePath("/");
}

export async function saveTeamAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const session = await requireAdmin();
  const id = formData.get("id")?.toString() || undefined;
  const leadIdRaw = formData.get("leadId")?.toString() || "";
  const memberIds = formData
    .getAll("memberIds")
    .map((v) => v.toString())
    .filter(Boolean);

  const parsed = teamSchema.safeParse({
    name: formData.get("name")?.toString() ?? "",
    description: formData.get("description")?.toString() ?? "",
    leadId: leadIdRaw || null,
    memberIds,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "اطلاعات تیم نامعتبر است." };
  }

  try {
    if (id) {
      await updateTeam(session.sub, id, parsed.data);
    } else {
      await createTeam(session.sub, parsed.data);
    }
    revalidatePath("/team");
    return { success: id ? "تیم ویرایش شد." : "تیم جدید ایجاد شد." };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "خطا در ذخیره اطلاعات تیم.",
    };
  }
}

export async function archiveTeamAction(id: string): Promise<void> {
  const session = await requireAdmin();
  await archiveTeam(session.sub, id);
  revalidatePath("/team");
  revalidatePath("/capacity");
  revalidatePath("/settings");
}
