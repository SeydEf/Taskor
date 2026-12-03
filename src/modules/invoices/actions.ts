"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionState } from "@/modules/auth/actions";
import { requireAdmin } from "@/modules/auth/session";
import {
  archiveInvoice,
  createInvoice,
  transitionInvoiceStatus,
  updateInvoice,
} from "./service";
import { invoiceSchema, invoiceTransitionSchema } from "./validators";

export async function saveInvoiceAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const session = await requireAdmin();
  const id = formData.get("id")?.toString() || undefined;

  const parsed = invoiceSchema.safeParse({
    invoiceNumber: formData.get("invoiceNumber")?.toString() ?? "",
    vendor: formData.get("vendor")?.toString() ?? "",
    deliveredBy: formData.get("deliveredBy")?.toString() ?? "",
    issuedAt: formData.get("issuedAt")?.toString() ?? "",
    receivedAt: formData.get("receivedAt")?.toString() ?? "",
    amountRaw: formData.get("amount")?.toString() ?? "",
    currency: formData.get("currency")?.toString() ?? "TOMAN",
    category: formData.get("category")?.toString() ?? "",
    description: formData.get("description")?.toString() ?? "",
    managerNotes: formData.get("managerNotes")?.toString() ?? "",
    handedToCommerceAt: formData.get("handedToCommerceAt")?.toString() ?? "",
    commerceReceiver: formData.get("commerceReceiver")?.toString() ?? "",
    handedToAccountingAt: formData.get("handedToAccountingAt")?.toString() ?? "",
    accountingReceiver: formData.get("accountingReceiver")?.toString() ?? "",
    status: formData.get("status")?.toString() ?? "INITIAL",
    projectId: formData.get("projectId")?.toString() || null,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "اطلاعات فاکتور نامعتبر است." };
  }

  try {
    if (id) {
      await updateInvoice(session.sub, id, parsed.data);
      revalidatePath(`/invoices/${id}`);
    } else {
      await createInvoice(session.sub, parsed.data);
    }
    revalidatePath("/invoices");
    revalidatePath("/");
    return { success: id ? "فاکتور ویرایش شد." : "فاکتور جدید ثبت شد." };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "خطا در ذخیره فاکتور.",
    };
  }
}

export async function transitionInvoiceAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const session = await requireAdmin();
  const parsed = invoiceTransitionSchema.safeParse({
    invoiceId: formData.get("invoiceId")?.toString() ?? "",
    status: formData.get("status")?.toString() ?? "",
    receiverName: formData.get("receiverName")?.toString() ?? "",
    handoverDate: formData.get("handoverDate")?.toString() ?? "",
    notes: formData.get("notes")?.toString() ?? "",
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "اطلاعات گردش فاکتور نامعتبر است." };
  }

  try {
    await transitionInvoiceStatus(session.sub, parsed.data);
    revalidatePath(`/invoices/${parsed.data.invoiceId}`);
    revalidatePath("/invoices");
    revalidatePath("/");
    return { success: "وضعیت و گردش فاکتور ثبت شد." };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "خطا در ثبت گردش فاکتور.",
    };
  }
}

export async function archiveInvoiceAction(
  id: string,
  redirectToList = false
): Promise<void> {
  const session = await requireAdmin();
  await archiveInvoice(session.sub, id);
  revalidatePath("/invoices");
  revalidatePath(`/invoices/${id}`);
  revalidatePath("/settings");
  revalidatePath("/");
  if (redirectToList) {
    redirect("/invoices");
  }
}
