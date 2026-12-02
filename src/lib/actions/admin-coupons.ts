"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { canAccessArea } from "@/lib/auth/rbac";
import { audit } from "@/lib/audit";
import { couponSchema } from "@/lib/validation";
import type { ActionState } from "@/lib/actions/auth";

async function requirePricingStaff() {
  const user = await getCurrentUser();
  if (!user || !canAccessArea(user.role, "pricing")) return null;
  return user;
}

export async function saveCoupon(
  couponId: string | null,
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const staff = await requirePricingStaff();
  if (!staff) return { ok: false, message: "Not authorized." };

  const raw: Record<string, FormDataEntryValue> = Object.fromEntries(formData);
  for (const key of ["maxDiscountRupees", "usageLimit", "perUserLimit"]) {
    if (raw[key] === "") delete raw[key];
  }
  const parsed = couponSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, errors: parsed.error.flatten().fieldErrors };
  const d = parsed.data;

  if (d.type === "PERCENT" && (d.value < 1 || d.value > 100)) {
    return { ok: false, message: "Percent discount must be between 1 and 100." };
  }
  if (d.b2bOnly && d.b2cOnly) {
    return { ok: false, message: "A coupon cannot be both B2B-only and B2C-only." };
  }

  const data = {
    code: d.code,
    description: d.description || null,
    type: d.type,
    // PERCENT stores the raw percentage; FIXED stores paise
    value: d.type === "PERCENT" ? Math.round(d.value) : Math.round(d.value * 100),
    minOrderValue: Math.round(d.minOrderValueRupees * 100),
    maxDiscount: d.maxDiscountRupees ? Math.round(d.maxDiscountRupees * 100) : null,
    usageLimit: d.usageLimit ?? null,
    perUserLimit: d.perUserLimit ?? null,
    b2bOnly: d.b2bOnly,
    b2cOnly: d.b2cOnly,
    isActive: d.isActive,
    expiresAt: d.expiresAt ? new Date(d.expiresAt) : null,
  };

  const clash = await db.coupon.findUnique({ where: { code: data.code } });
  if (clash && clash.id !== couponId) {
    return { ok: false, message: `Code ${data.code} is already in use.` };
  }

  if (couponId) {
    await db.coupon.update({ where: { id: couponId }, data });
  } else {
    await db.coupon.create({ data });
  }

  await audit({
    actorId: staff.id,
    action: couponId ? "coupon.update" : "coupon.create",
    entity: "coupon",
    entityId: couponId,
    meta: { code: data.code, type: data.type, value: data.value },
  });
  revalidatePath("/admin/coupons");
  return { ok: true, message: couponId ? "Coupon updated." : "Coupon created." };
}

export async function toggleCoupon(couponId: string, isActive: boolean): Promise<ActionState> {
  const staff = await requirePricingStaff();
  if (!staff) return { ok: false, message: "Not authorized." };
  await db.coupon.update({ where: { id: couponId }, data: { isActive } });
  await audit({
    actorId: staff.id,
    action: isActive ? "coupon.activate" : "coupon.deactivate",
    entity: "coupon",
    entityId: couponId,
  });
  revalidatePath("/admin/coupons");
  return { ok: true, message: isActive ? "Coupon activated." : "Coupon deactivated." };
}

export async function deleteCoupon(couponId: string): Promise<ActionState> {
  const staff = await requirePricingStaff();
  if (!staff) return { ok: false, message: "Not authorized." };
  const coupon = await db.coupon.findUnique({ where: { id: couponId } });
  if (!coupon) return { ok: false, message: "Coupon not found." };
  if (coupon.usedCount > 0) {
    // keep history intact — deactivate instead of deleting
    await db.coupon.update({ where: { id: couponId }, data: { isActive: false } });
    await audit({ actorId: staff.id, action: "coupon.deactivate", entity: "coupon", entityId: couponId });
    revalidatePath("/admin/coupons");
    return { ok: true, message: "Coupon has been used before, so it was deactivated instead of deleted." };
  }
  await db.coupon.delete({ where: { id: couponId } });
  await audit({
    actorId: staff.id,
    action: "coupon.delete",
    entity: "coupon",
    entityId: couponId,
    meta: { code: coupon.code },
  });
  revalidatePath("/admin/coupons");
  return { ok: true, message: "Coupon deleted." };
}
