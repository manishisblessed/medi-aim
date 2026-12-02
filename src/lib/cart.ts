import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { resolvePrice, splitGst, type PriceContext } from "@/lib/pricing";
import { getShippingConfig } from "@/lib/settings";
import type { B2BPriceList } from "@prisma/client";

export const CART_COOKIE = "aim_cart";

const cartInclude = {
  items: {
    orderBy: { addedAt: "asc" as const },
    include: {
      product: {
        include: {
          images: { where: { isPrimary: true }, take: 1 },
          qtyDiscounts: true,
          inventory: true,
        },
      },
      variant: true,
    },
  },
};

/** Read-only cart lookup (never creates cookies). */
export const getCart = cache(async () => {
  const user = await getCurrentUser();
  if (user) {
    return db.cart.findFirst({
      where: { userId: user.id },
      include: cartInclude,
      orderBy: { updatedAt: "desc" },
    });
  }
  const cookieStore = await cookies();
  const token = cookieStore.get(CART_COOKIE)?.value;
  if (!token) return null;
  return db.cart.findUnique({ where: { sessionToken: token }, include: cartInclude });
});

export const getCartCount = cache(async (): Promise<number> => {
  const cart = await getCart();
  return cart?.items.reduce((n, i) => n + i.quantity, 0) ?? 0;
});

export async function getPriceContext(): Promise<PriceContext> {
  const user = await getCurrentUser();
  const isB2B = user?.role === "B2B_CUSTOMER" && user.businessProfile?.status === "APPROVED";
  if (!isB2B || !user) return { isB2B: false };
  const rows = await db.b2BPriceList.findMany({ where: { userId: user.id } });
  const priceList = new Map<string, B2BPriceList>(rows.map((r) => [r.productId, r]));
  return { isB2B: true, priceList };
}

export interface CartTotals {
  itemCount: number;
  subtotalExTax: number;
  tax: number;
  discount: number;
  shipping: number;
  total: number;
  couponCode: string | null;
  freeShippingAbove: number; // paise, admin-configurable
  lines: {
    itemId: string;
    productId: string;
    variantId: string | null;
    name: string;
    variantName: string | null;
    slug: string;
    sku: string;
    imageUrl: string | null;
    quantity: number;
    minQty: number;
    unitPrice: number; // tax-inclusive
    mrp: number;
    lineTotal: number;
    gstRate: number;
    inStock: boolean;
    availableQty: number;
    priceSource: string;
  }[];
  issues: string[];
}

// Defaults live in settings.ts; admin can override via the settings table.

export async function computeCartTotals(): Promise<CartTotals> {
  const cart = await getCart();
  const ctx = await getPriceContext();
  const issues: string[] = [];

  const lines: CartTotals["lines"] = [];
  let subtotalInclTax = 0;
  let tax = 0;

  for (const item of cart?.items ?? []) {
    const p = item.product;
    if (p.status !== "ACTIVE") {
      issues.push(`"${p.name}" is no longer available and will be skipped.`);
      continue;
    }
    const availableQty = p.inventory.reduce((n, inv) => {
      if (item.variantId && inv.variantId !== item.variantId) return n;
      if (!item.variantId && inv.variantId) return n;
      return n + Math.max(inv.quantity - inv.reserved, 0);
    }, 0);

    const resolved = resolvePrice(p, ctx, item.quantity);
    const unitPrice = item.variant?.sellingPrice && !ctx.isB2B
      ? item.variant.sellingPrice
      : item.variant?.wholesalePrice && ctx.isB2B
        ? item.variant.wholesalePrice
        : resolved.unitPrice;
    const mrp = item.variant?.mrp ?? resolved.mrp;

    const lineTotal = unitPrice * item.quantity;
    const { tax: lineTax } = splitGst(lineTotal, p.gstRate);

    if (availableQty < item.quantity) {
      issues.push(
        availableQty === 0
          ? `"${p.name}" is out of stock.`
          : `Only ${availableQty} left of "${p.name}".`
      );
    }

    subtotalInclTax += lineTotal;
    tax += lineTax;
    lines.push({
      itemId: item.id,
      productId: p.id,
      variantId: item.variantId,
      name: p.name,
      variantName: item.variant?.name ?? null,
      slug: p.slug,
      sku: item.variant?.sku ?? p.sku,
      imageUrl: p.images[0]?.url ?? null,
      quantity: item.quantity,
      minQty: resolved.minQty,
      unitPrice,
      mrp,
      lineTotal,
      gstRate: p.gstRate,
      inStock: availableQty >= item.quantity,
      availableQty,
      priceSource: resolved.source,
    });
  }

  // Coupon
  let discount = 0;
  let couponCode: string | null = null;
  if (cart?.couponCode) {
    const coupon = await db.coupon.findUnique({ where: { code: cart.couponCode } });
    const now = new Date();
    const valid =
      coupon &&
      coupon.isActive &&
      (!coupon.startsAt || coupon.startsAt <= now) &&
      (!coupon.expiresAt || coupon.expiresAt >= now) &&
      (!coupon.usageLimit || coupon.usedCount < coupon.usageLimit) &&
      subtotalInclTax >= coupon.minOrderValue &&
      (!coupon.b2bOnly || ctx.isB2B) &&
      (!coupon.b2cOnly || !ctx.isB2B);
    if (valid && coupon) {
      discount =
        coupon.type === "PERCENT"
          ? Math.min(
              Math.round((subtotalInclTax * coupon.value) / 100),
              coupon.maxDiscount ?? Number.MAX_SAFE_INTEGER
            )
          : Math.min(coupon.value, subtotalInclTax);
      couponCode = coupon.code;
    } else if (cart.couponCode) {
      issues.push(`Coupon ${cart.couponCode} is not applicable and was ignored.`);
    }
  }

  const { freeShippingAbove, flatShipping } = await getShippingConfig();
  const afterDiscount = subtotalInclTax - discount;
  const shipping = afterDiscount >= freeShippingAbove || lines.length === 0 ? 0 : flatShipping;
  const total = afterDiscount + shipping;

  return {
    itemCount: lines.reduce((n, l) => n + l.quantity, 0),
    subtotalExTax: subtotalInclTax - tax,
    tax,
    discount,
    shipping,
    total,
    couponCode,
    freeShippingAbove,
    lines,
    issues,
  };
}
