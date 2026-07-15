"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { addItem, removeItem, setItemQuantity } from "@/lib/services/cart";

/**
 * Cart server actions — thin: Zod parse → service → revalidate.
 * They never trust client-sent prices; only IDs and quantities travel.
 */

const addSchema = z.object({
  variantId: z.string().min(1),
  quantity: z.coerce.number().int().min(1).max(10).catch(1),
});

export async function addToCartAction(formData: FormData): Promise<void> {
  const parsed = addSchema.safeParse({
    variantId: formData.get("variantId"),
    quantity: formData.get("quantity") ?? 1,
  });
  if (!parsed.success) return;
  try {
    await addItem(parsed.data.variantId, parsed.data.quantity);
  } catch (err) {
    // Out of stock / inactive product — the page re-render shows the state.
    console.error("[cart] addItem failed:", err);
  }
  revalidatePath("/cos");
  revalidatePath("/", "layout");
}

/** Product-page variant: add, then jump to the cart for clear feedback. */
export async function addToCartAndGoAction(formData: FormData): Promise<void> {
  await addToCartAction(formData);
  const { redirect } = await import("next/navigation");
  redirect("/cos");
}

const qtySchema = z.object({
  itemId: z.string().min(1),
  quantity: z.coerce.number().int().min(0).max(10),
});

export async function setQuantityAction(formData: FormData): Promise<void> {
  const parsed = qtySchema.safeParse({
    itemId: formData.get("itemId"),
    quantity: formData.get("quantity"),
  });
  if (!parsed.success) return;
  await setItemQuantity(parsed.data.itemId, parsed.data.quantity);
  revalidatePath("/cos");
  revalidatePath("/", "layout");
}

export async function removeItemAction(formData: FormData): Promise<void> {
  const itemId = formData.get("itemId");
  if (typeof itemId !== "string" || !itemId) return;
  await removeItem(itemId);
  revalidatePath("/cos");
  revalidatePath("/", "layout");
}
