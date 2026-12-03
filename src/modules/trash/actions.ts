"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/modules/auth/session";
import {
  purgeTrashItem,
  restoreTrashItem,
  type TrashEntityType,
} from "./service";

function revalidateAllViews() {
  revalidatePath("/settings");
  revalidatePath("/projects");
  revalidatePath("/team");
  revalidatePath("/tasks");
  revalidatePath("/daily");
  revalidatePath("/calendar");
  revalidatePath("/capacity");
  revalidatePath("/equipment");
  revalidatePath("/invoices");
  revalidatePath("/");
}

export async function restoreTrashItemAction(
  entityType: TrashEntityType,
  id: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await requireAdmin();
  try {
    await restoreTrashItem(session.sub, entityType, id);
    revalidateAllViews();
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "خطا در بازیابی مورد.",
    };
  }
}

export async function purgeTrashItemAction(
  entityType: TrashEntityType,
  id: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await requireAdmin();
  try {
    await purgeTrashItem(session.sub, entityType, id);
    revalidateAllViews();
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "خطا در حذف کامل.",
    };
  }
}
