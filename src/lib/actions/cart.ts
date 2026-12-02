"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { randomBytes } from "crypto";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { CART_COOKIE } from "@/lib/cart";

export type CartActionResult = { ok: boolean; message?: string; count?: number };

/** Find or create the active cart for the current user/guest. May set a cookie. */
async function resolveCart() {
  const user = await getCurrentUser();
  const cookieStore = await cookies();
  const token = cookieStore.get(CART_COOKIE)?.value;

  if (user) {
    let cart = await db.cart.findFirst({ where: { userId: user.id } });
    // merge guest cart into user cart on first touch after login
    if (token) {
      const guestCart = await db.cart.findUnique({
        where: { sessionToken: token },
        include: { items: true },
      });
      if (guestCart && !guestCart.userId) {
        if (!cart) {
          cart = await db.cart.update({
            where: { id: guestCart.id },
            data: { userId: user.id, sessionToken: null },
          });
        } else {
          for (const item of guestCart.items) {
            // NULL variantIds don't match in composite uniques on Postgres — use find+update
            const dup = await db.cartItem.findFirst({
              where: { cartId: cart.id, productId: item.productId, variantId: item.variantId },
            });
            if (dup) {
              await db.cartItem.update({
                where: { id: dup.id },
                data: { quantity: { increment: item.quantity } },
              });
            } else {
              await db.cartItem.create({
                data: {
                  cartId: cart.id,
                  productId: item.productId,
                  variantId: item.variantId,
                  quantity: item.quantity,
                },
              });
            }
          }
          await db.cart.delete({ where: { id: guestCart.id } });
        }
        cookieStore.delete(CART_COOKIE);
      }
    }
    if (!cart) cart = await db.cart.create({ data: { userId: user.id } });
    return cart;
  }

  // guest
  if (token) {
    const existing = await db.cart.findUnique({ where: { sessionToken: token } });
    if (existing) return existing;
  }
  const newToken = randomBytes(24).toString("hex");
  const cart = await db.cart.create({ data: { sessionToken: newToken } });
  cookieStore.set(CART_COOKIE, newToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return cart;
}

export async function addToCart(
  productId: string,
  quantity = 1,
  variantId?: string | null
): Promise<CartActionResult> {
  if (!productId || quantity < 1 || quantity > 10000) {
    return { ok: false, message: "Invalid quantity." };
  }

  const product = await db.product.findUnique({
    where: { id: productId },
    include: { inventory: true, variants: true },
  });
  if (!product || product.status !== "ACTIVE") {
    return { ok: false, message: "This product is not available." };
  }
  if (product.requiresRx || product.complianceClass === "SCHEDULE_DRUG") {
    return { ok: false, message: "This product requires a prescription and cannot be ordered online yet." };
  }
  if (variantId && !product.variants.some((v) => v.id === variantId && v.isActive)) {
    return { ok: false, message: "Selected variant is unavailable." };
  }

  const user = await getCurrentUser();
  const isB2B = user?.role === "B2B_CUSTOMER";
  const minQty = isB2B ? product.b2bMinOrderQty : product.minOrderQty;

  const available = product.inventory.reduce((n, inv) => {
    if (variantId && inv.variantId !== variantId) return n;
    if (!variantId && inv.variantId) return n;
    return n + Math.max(inv.quantity - inv.reserved, 0);
  }, 0);
  if (available < 1) return { ok: false, message: "Out of stock." };

  const cart = await resolveCart();
  const existing = await db.cartItem.findFirst({
    where: { cartId: cart.id, productId, variantId: variantId ?? null },
  });
  const newQty = Math.max((existing?.quantity ?? 0) + quantity, minQty);

  if (newQty > available) {
    return { ok: false, message: `Only ${available} units available.` };
  }
  if (product.maxOrderQty && newQty > product.maxOrderQty) {
    return { ok: false, message: `Maximum ${product.maxOrderQty} units per order.` };
  }

  if (existing) {
    await db.cartItem.update({ where: { id: existing.id }, data: { quantity: newQty } });
  } else {
    await db.cartItem.create({
      data: { cartId: cart.id, productId, variantId: variantId ?? null, quantity: newQty },
    });
  }

  revalidatePath("/cart");
  const count = await db.cartItem.aggregate({
    where: { cartId: cart.id },
    _sum: { quantity: true },
  });
  return { ok: true, message: "Added to cart", count: count._sum.quantity ?? 0 };
}

export async function updateCartItemQty(itemId: string, quantity: number): Promise<CartActionResult> {
  const cart = await resolveCart();
  const item = await db.cartItem.findFirst({
    where: { id: itemId, cartId: cart.id },
    include: { product: { include: { inventory: true } } },
  });
  if (!item) return { ok: false, message: "Item not found." };

  if (quantity <= 0) {
    await db.cartItem.delete({ where: { id: item.id } });
    revalidatePath("/cart");
    return { ok: true, message: "Removed from cart" };
  }

  const user = await getCurrentUser();
  const minQty =
    user?.role === "B2B_CUSTOMER" ? item.product.b2bMinOrderQty : item.product.minOrderQty;
  if (quantity < minQty) {
    return { ok: false, message: `Minimum order quantity is ${minQty}.` };
  }

  const available = item.product.inventory.reduce((n, inv) => {
    if (item.variantId && inv.variantId !== item.variantId) return n;
    if (!item.variantId && inv.variantId) return n;
    return n + Math.max(inv.quantity - inv.reserved, 0);
  }, 0);
  if (quantity > available) return { ok: false, message: `Only ${available} units available.` };
  if (item.product.maxOrderQty && quantity > item.product.maxOrderQty) {
    return { ok: false, message: `Maximum ${item.product.maxOrderQty} units per order.` };
  }

  await db.cartItem.update({ where: { id: item.id }, data: { quantity } });
  revalidatePath("/cart");
  return { ok: true };
}

export async function removeCartItem(itemId: string): Promise<CartActionResult> {
  const cart = await resolveCart();
  await db.cartItem.deleteMany({ where: { id: itemId, cartId: cart.id } });
  revalidatePath("/cart");
  return { ok: true, message: "Removed from cart" };
}

export async function applyCoupon(code: string): Promise<CartActionResult> {
  const normalized = code.trim().toUpperCase();
  if (!/^[A-Z0-9_-]{3,24}$/.test(normalized)) {
    return { ok: false, message: "Invalid coupon code." };
  }
  const coupon = await db.coupon.findUnique({ where: { code: normalized } });
  const now = new Date();
  if (
    !coupon ||
    !coupon.isActive ||
    (coupon.startsAt && coupon.startsAt > now) ||
    (coupon.expiresAt && coupon.expiresAt < now) ||
    (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit)
  ) {
    return { ok: false, message: "This coupon is invalid or expired." };
  }

  const user = await getCurrentUser();
  const isB2B = user?.role === "B2B_CUSTOMER" && user.businessProfile?.status === "APPROVED";
  if (coupon.b2bOnly && !isB2B) return { ok: false, message: "This coupon is for business accounts only." };
  if (coupon.b2cOnly && isB2B) return { ok: false, message: "This coupon is for retail customers only." };
  if (coupon.perUserLimit && user) {
    const used = await db.order.count({
      where: { userId: user.id, couponCode: normalized, status: { notIn: ["CANCELLED"] } },
    });
    if (used >= coupon.perUserLimit) {
      return { ok: false, message: "You have already used this coupon." };
    }
  }

  const cart = await resolveCart();
  await db.cart.update({ where: { id: cart.id }, data: { couponCode: normalized } });
  revalidatePath("/cart");
  return { ok: true, message: `Coupon ${normalized} applied` };
}

export async function removeCoupon(): Promise<CartActionResult> {
  const cart = await resolveCart();
  await db.cart.update({ where: { id: cart.id }, data: { couponCode: null } });
  revalidatePath("/cart");
  return { ok: true, message: "Coupon removed" };
}

// ── Wishlist ──────────────────────────────────────────────────
export async function toggleWishlist(productId: string): Promise<CartActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, message: "Please log in to save items." };

  const existing = await db.wishlistItem.findUnique({
    where: { userId_productId: { userId: user.id, productId } },
  });
  if (existing) {
    await db.wishlistItem.delete({ where: { id: existing.id } });
    revalidatePath("/wishlist");
    return { ok: true, message: "Removed from wishlist" };
  }
  await db.wishlistItem.create({ data: { userId: user.id, productId } });
  revalidatePath("/wishlist");
  return { ok: true, message: "Saved to wishlist" };
}
