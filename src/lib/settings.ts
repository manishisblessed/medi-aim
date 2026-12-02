import "server-only";
import { db } from "@/lib/db";

/** Runtime store settings stored in the settings table (strings). */
export async function getSetting(key: string): Promise<string | null> {
  const row = await db.setting.findUnique({ where: { key } });
  return row?.value ?? null;
}

export async function getSettings(keys: string[]): Promise<Record<string, string>> {
  const rows = await db.setting.findMany({ where: { key: { in: keys } } });
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

export const SHIPPING_DEFAULTS = {
  freeShippingAbove: 200000, // ₹2,000 in paise
  flatShipping: 9900, // ₹99 in paise
};

/** Shipping charges configured by the admin (values stored in rupees). */
export async function getShippingConfig(): Promise<{
  freeShippingAbove: number;
  flatShipping: number;
}> {
  const s = await getSettings(["free_shipping_above", "flat_shipping"]);
  const freeRupees = Number(s.free_shipping_above);
  const flatRupees = Number(s.flat_shipping);
  return {
    freeShippingAbove:
      Number.isFinite(freeRupees) && freeRupees >= 0
        ? Math.round(freeRupees * 100)
        : SHIPPING_DEFAULTS.freeShippingAbove,
    flatShipping:
      Number.isFinite(flatRupees) && flatRupees >= 0
        ? Math.round(flatRupees * 100)
        : SHIPPING_DEFAULTS.flatShipping,
  };
}
