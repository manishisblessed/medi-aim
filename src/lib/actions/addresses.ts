"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { addressSchema } from "@/lib/validation";
import type { ActionState } from "@/lib/actions/auth";

export async function saveAddress(
  addressId: string | null,
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, message: "Please log in." };

  const parsed = addressSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, errors: parsed.error.flatten().fieldErrors };
  const data = parsed.data;

  if (addressId) {
    const existing = await db.address.findFirst({ where: { id: addressId, userId: user.id } });
    if (!existing) return { ok: false, message: "Address not found." };
    await db.address.update({
      where: { id: addressId },
      data: {
        ...data,
        line2: data.line2 || null,
        landmark: data.landmark || null,
      },
    });
  } else {
    const count = await db.address.count({ where: { userId: user.id } });
    await db.address.create({
      data: {
        ...data,
        line2: data.line2 || null,
        landmark: data.landmark || null,
        userId: user.id,
        isDefault: data.isDefault || count === 0,
      },
    });
  }

  if (data.isDefault) {
    await db.address.updateMany({
      where: { userId: user.id, ...(addressId ? { id: { not: addressId } } : {}) },
      data: { isDefault: false },
    });
    if (addressId) {
      await db.address.update({ where: { id: addressId }, data: { isDefault: true } });
    } else {
      const latest = await db.address.findFirst({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
      });
      if (latest) await db.address.update({ where: { id: latest.id }, data: { isDefault: true } });
    }
  }

  revalidatePath("/account/addresses");
  revalidatePath("/checkout");
  return { ok: true, message: addressId ? "Address updated." : "Address added." };
}

export async function deleteAddress(addressId: string): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, message: "Please log in." };
  await db.address.deleteMany({ where: { id: addressId, userId: user.id } });
  revalidatePath("/account/addresses");
  return { ok: true, message: "Address removed." };
}
