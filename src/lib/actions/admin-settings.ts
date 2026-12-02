"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { canAccessArea } from "@/lib/auth/rbac";
import { audit } from "@/lib/audit";
import type { ActionState } from "@/lib/actions/auth";

const settingsSchema = z.object({
  codEnabled: z.coerce.boolean().default(false),
  freeShippingAboveRupees: z.coerce.number().min(0).max(10000000),
  flatShippingRupees: z.coerce.number().min(0).max(100000),
});

export async function saveStoreSettings(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const staff = await getCurrentUser();
  if (!staff || !canAccessArea(staff.role, "settings")) {
    return { ok: false, message: "Not authorized." };
  }

  const raw: Record<string, FormDataEntryValue> = Object.fromEntries(formData);
  if (raw.codEnabled === "") delete raw.codEnabled;
  const parsed = settingsSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, errors: parsed.error.flatten().fieldErrors };
  const d = parsed.data;

  const entries: [string, string][] = [
    ["cod_enabled", d.codEnabled ? "true" : "false"],
    ["free_shipping_above", String(d.freeShippingAboveRupees)],
    ["flat_shipping", String(d.flatShippingRupees)],
  ];

  for (const [key, value] of entries) {
    await db.setting.upsert({ where: { key }, create: { key, value }, update: { value } });
  }

  await audit({
    actorId: staff.id,
    action: "settings.update",
    entity: "setting",
    meta: Object.fromEntries(entries),
  });
  revalidatePath("/admin/settings");
  revalidatePath("/cart");
  revalidatePath("/checkout");
  return { ok: true, message: "Store settings saved." };
}
