"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { toPersianDigits } from "@/lib/persian";
import type { ActionState } from "@/modules/auth/actions";
import { requireAdmin } from "@/modules/auth/session";
import {
  archiveEquipment,
  createEquipment,
  createEquipmentBatch,
  recordEquipmentMovement,
  updateEquipment,
} from "./service";
import {
  equipmentBatchSchema,
  equipmentExtraUnitsSchema,
  equipmentMovementSchema,
  equipmentSchema,
} from "./validators";

export async function saveEquipmentAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const session = await requireAdmin();
  const id = formData.get("id")?.toString() || undefined;
  const batchPayloadRaw = formData.get("batchPayload")?.toString();

  if (!id && batchPayloadRaw) {
    let rawJson: unknown;
    try {
      rawJson = JSON.parse(batchPayloadRaw);
    } catch {
      return { error: "فرمت داده‌های ارسالی نامعتبر است." };
    }

    const parsedBatch = equipmentBatchSchema.safeParse(rawJson);
    if (!parsedBatch.success) {
      return {
        error:
          parsedBatch.error.issues[0]?.message ?? "اطلاعات تجهیزات نامعتبر است.",
      };
    }

    try {
      const created = await createEquipmentBatch(session.sub, parsedBatch.data);
      revalidatePath("/equipment");
      revalidatePath("/");
      return {
        success:
          created.length > 1
            ? `${toPersianDigits(created.length)} تجهیز با موفقیت ثبت شد.`
            : "تجهیز جدید ثبت شد.",
      };
    } catch (err) {
      return {
        error: err instanceof Error ? err.message : "خطا در ذخیره تجهیزات.",
      };
    }
  }

  const parsed = equipmentSchema.safeParse({
    trackingCode: formData.get("trackingCode")?.toString() ?? "",
    name: formData.get("name")?.toString() ?? "",
    category: formData.get("category")?.toString() ?? "",
    brand: formData.get("brand")?.toString() ?? "",
    model: formData.get("model")?.toString() ?? "",
    serialNumber: formData.get("serialNumber")?.toString() ?? "",
    quantity: formData.get("quantity")?.toString() ?? "1",
    appearanceCondition: formData.get("appearanceCondition")?.toString() ?? "",
    deliveredBy: formData.get("deliveredBy")?.toString() ?? "",
    receivedBy: formData.get("receivedBy")?.toString() ?? "",
    receivedAt: formData.get("receivedAt")?.toString() ?? "",
    storageLocation: formData.get("storageLocation")?.toString() ?? "",
    faultDescription: formData.get("faultDescription")?.toString() ?? "",
    status: formData.get("status")?.toString() ?? "REGISTERED",
    projectId: formData.get("projectId")?.toString() || null,
    taskId: formData.get("taskId")?.toString() || null,
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "اطلاعات تجهیز نامعتبر است.",
    };
  }

  let extraUnits: ReturnType<typeof equipmentExtraUnitsSchema.parse> = [];
  const extraUnitsRaw = formData.get("extraUnits")?.toString();
  if (id && extraUnitsRaw) {
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(extraUnitsRaw);
    } catch {
      return { error: "فرمت اطلاعات واحدهای جدید نامعتبر است." };
    }
    const parsedExtra = equipmentExtraUnitsSchema.safeParse(parsedJson);
    if (!parsedExtra.success) {
      return {
        error:
          parsedExtra.error.issues[0]?.message ??
          "اطلاعات واحدهای جدید نامعتبر است.",
      };
    }
    extraUnits = parsedExtra.data;
  }

  try {
    if (id) {
      await updateEquipment(session.sub, id, parsed.data, extraUnits);
      revalidatePath(`/equipment/${id}`);
    } else {
      await createEquipment(session.sub, parsed.data);
    }
    revalidatePath("/equipment");
    revalidatePath("/");
    return {
      success: id
        ? extraUnits.length > 0
          ? `تجهیز ویرایش شد و ${toPersianDigits(extraUnits.length)} واحد جدید ثبت شد.`
          : "اطلاعات تجهیز ویرایش شد."
        : "تجهیز جدید ثبت شد.",
    };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "خطا در ذخیره تجهیز.",
    };
  }
}

export async function recordEquipmentMovementAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const session = await requireAdmin();
  const parsed = equipmentMovementSchema.safeParse({
    equipmentId: formData.get("equipmentId")?.toString() ?? "",
    movementType: formData.get("movementType")?.toString() ?? "",
    toStatus: formData.get("toStatus")?.toString() || undefined,
    toLocation: formData.get("toLocation")?.toString() ?? "",
    deliveredBy: formData.get("deliveredBy")?.toString() ?? "",
    handoverPerson: formData.get("handoverPerson")?.toString() ?? "",
    notes: formData.get("notes")?.toString() ?? "",
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "اطلاعات گردش نامعتبر است." };
  }

  try {
    await recordEquipmentMovement(session.sub, parsed.data);
    revalidatePath(`/equipment/${parsed.data.equipmentId}`);
    revalidatePath("/equipment");
    revalidatePath("/");
    return { success: "رویداد گردش تجهیز ثبت شد." };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "خطا در ثبت گردش.",
    };
  }
}

export async function archiveEquipmentAction(
  id: string,
  redirectToList = false
): Promise<void> {
  const session = await requireAdmin();
  await archiveEquipment(session.sub, id);
  revalidatePath("/equipment");
  revalidatePath(`/equipment/${id}`);
  revalidatePath("/settings");
  revalidatePath("/");
  if (redirectToList) {
    redirect("/equipment");
  }
}
