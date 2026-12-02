"use server";

import { headers } from "next/headers";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { computeCartTotals, getCart } from "@/lib/cart";
import { generateNumber } from "@/lib/utils";
import { splitGst } from "@/lib/pricing";
import { reserveStock, finalizeCodOrder, finalizePaidOrder } from "@/lib/orders";
import {
  razorpayConfigured,
  createRazorpayOrder,
  verifyPaymentSignature,
} from "@/lib/payments/razorpay";
import { rateLimit, LIMITS } from "@/lib/rate-limit";
import { checkoutSchema } from "@/lib/validation";
import { audit } from "@/lib/audit";

export interface PlaceOrderResult {
  ok: boolean;
  message?: string;
  orderId?: string;
  orderNumber?: string;
  /** present when online payment is required */
  payment?: {
    keyId: string;
    razorpayOrderId: string;
    amount: number;
    currency: string;
    name: string;
    email: string;
    contact: string;
  };
  /** redirect target for COD orders */
  redirect?: string;
}

async function isCodEnabled(): Promise<boolean> {
  const setting = await db.setting.findUnique({ where: { key: "cod_enabled" } });
  return setting ? setting.value === "true" : true;
}

export async function placeOrderAction(formData: FormData): Promise<PlaceOrderResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, message: "Please log in to checkout." };

  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (!rateLimit(`checkout:${user.id}:${ip}`, LIMITS.checkout).ok) {
    return { ok: false, message: "Too many attempts — please wait a moment." };
  }

  const parsed = checkoutSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "Please select an address and payment method." };
  const { addressId, billingAddressId, paymentMethod, customerNote } = parsed.data;

  if (paymentMethod === "COD" && !(await isCodEnabled())) {
    return { ok: false, message: "Cash on Delivery is currently unavailable." };
  }
  if (paymentMethod === "RAZORPAY" && !razorpayConfigured()) {
    return {
      ok: false,
      message: "Online payment is not configured yet. Please choose Cash on Delivery.",
    };
  }

  const address = await db.address.findFirst({ where: { id: addressId, userId: user.id } });
  if (!address) return { ok: false, message: "Delivery address not found." };
  const billing = billingAddressId
    ? await db.address.findFirst({ where: { id: billingAddressId, userId: user.id } })
    : null;

  // Server-side recompute — never trust client totals
  const totals = await computeCartTotals();
  if (totals.lines.length === 0) return { ok: false, message: "Your cart is empty." };
  const blocking = totals.issues.filter((i) => !i.includes("Coupon"));
  if (blocking.length > 0) {
    return { ok: false, message: blocking[0] };
  }

  const isB2B = user.role === "B2B_CUSTOMER" && user.businessProfile?.status === "APPROVED";
  const orderNumber = generateNumber("AIM");

  const addressSnapshot = {
    label: address.label,
    fullName: address.fullName,
    phone: address.phone,
    line1: address.line1,
    line2: address.line2,
    landmark: address.landmark,
    city: address.city,
    state: address.state,
    pincode: address.pincode,
    country: address.country,
  };

  try {
    const order = await db.$transaction(async (tx) => {
      await reserveStock(
        tx,
        totals.lines.map((l) => ({
          productId: l.productId,
          variantId: l.variantId,
          quantity: l.quantity,
          name: l.name,
        })),
        orderNumber
      );

      const order = await tx.order.create({
        data: {
          orderNumber,
          userId: user.id,
          channel: isB2B ? "B2B" : "B2C",
          status: "PENDING_PAYMENT",
          paymentMethod,
          subtotal: totals.subtotalExTax + totals.tax,
          discount: totals.discount,
          couponCode: totals.couponCode,
          taxAmount: totals.tax,
          shippingCharge: totals.shipping,
          total: totals.total,
          shippingAddress: addressSnapshot,
          billingAddress: billing
            ? {
                fullName: billing.fullName,
                phone: billing.phone,
                line1: billing.line1,
                line2: billing.line2,
                city: billing.city,
                state: billing.state,
                pincode: billing.pincode,
                country: billing.country,
              }
            : addressSnapshot,
          customerNote: customerNote || null,
          items: {
            create: totals.lines.map((l) => {
              const { tax } = splitGst(l.lineTotal, l.gstRate);
              return {
                productId: l.productId,
                variantId: l.variantId,
                name: l.variantName ? `${l.name} (${l.variantName})` : l.name,
                sku: l.sku,
                imageUrl: l.imageUrl,
                unitPrice: l.unitPrice,
                mrp: l.mrp,
                gstRate: l.gstRate,
                gstAmount: tax,
                quantity: l.quantity,
                lineTotal: l.lineTotal,
              };
            }),
          },
        },
      });

      await tx.orderStatusHistory.create({
        data: { orderId: order.id, status: "PENDING_PAYMENT", note: `Order placed (${paymentMethod})` },
      });

      return order;
    }, { timeout: 20000 });

    // clear cart
    const cart = await getCart();
    if (cart) await db.cartItem.deleteMany({ where: { cartId: cart.id } });
    if (cart?.couponCode) {
      await db.cart.update({ where: { id: cart.id }, data: { couponCode: null } });
    }

    await audit({
      actorId: user.id,
      action: "order.placed",
      entity: "order",
      entityId: order.id,
      meta: { orderNumber, total: order.total, paymentMethod },
      ip,
    });

    if (paymentMethod === "COD") {
      await db.payment.create({
        data: {
          orderId: order.id,
          provider: "cod",
          method: "cod",
          amount: order.total,
          status: "CREATED",
        },
      });
      await finalizeCodOrder(order.id);
      return {
        ok: true,
        orderId: order.id,
        orderNumber,
        redirect: `/checkout/success?order=${order.id}`,
      };
    }

    // Razorpay flow
    const rzpOrder = await createRazorpayOrder(order.total, orderNumber);
    await db.payment.create({
      data: {
        orderId: order.id,
        provider: "razorpay",
        providerOrderId: rzpOrder.id,
        amount: order.total,
        status: "CREATED",
      },
    });

    return {
      ok: true,
      orderId: order.id,
      orderNumber,
      payment: {
        keyId: process.env.RAZORPAY_KEY_ID!,
        razorpayOrderId: rzpOrder.id,
        amount: order.total,
        currency: "INR",
        name: user.name,
        email: user.email,
        contact: user.phone ?? address.phone,
      },
    };
  } catch (err) {
    const message =
      err instanceof Error && err.message.startsWith("Insufficient stock")
        ? err.message
        : "Could not place the order. Please try again.";
    console.error("[checkout] placeOrder failed:", err);
    return { ok: false, message };
  }
}

/** Server-side verification of the Razorpay checkout response. */
export async function verifyPaymentAction(params: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}): Promise<{ ok: boolean; message?: string; redirect?: string }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, message: "Session expired — log in to see your order." };

  const valid = verifyPaymentSignature({
    orderId: params.razorpayOrderId,
    paymentId: params.razorpayPaymentId,
    signature: params.razorpaySignature,
  });
  if (!valid) {
    await audit({
      actorId: user.id,
      action: "payment.signature_invalid",
      entity: "payment",
      entityId: params.razorpayOrderId,
    });
    return { ok: false, message: "Payment verification failed. If money was deducted it will be reconciled automatically." };
  }

  const payment = await db.payment.findUnique({
    where: { providerOrderId: params.razorpayOrderId },
    include: { order: { select: { userId: true, id: true } } },
  });
  if (!payment || payment.order.userId !== user.id) {
    return { ok: false, message: "Payment record not found." };
  }

  await db.payment.update({
    where: { id: payment.id },
    data: { signature: params.razorpaySignature },
  });

  const { order } = await finalizePaidOrder({
    paymentDbId: payment.id,
    providerPaymentId: params.razorpayPaymentId,
    actor: user.id,
  });

  return { ok: true, redirect: `/checkout/success?order=${order.id}` };
}

/** Record a failed/dismissed payment attempt (non-authoritative; webhook reconciles). */
export async function markPaymentFailed(razorpayOrderId: string, reason?: string): Promise<void> {
  const user = await getCurrentUser();
  if (!user) return;
  await db.payment.updateMany({
    where: {
      providerOrderId: razorpayOrderId,
      status: "CREATED",
      order: { is: { userId: user.id } },
    },
    data: { status: "FAILED", failureReason: reason ?? "Checkout dismissed" },
  });
}

/** Retry payment for an existing PENDING_PAYMENT order. */
export async function retryPaymentAction(orderId: string): Promise<PlaceOrderResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, message: "Please log in." };
  if (!razorpayConfigured()) return { ok: false, message: "Online payment is not configured." };

  const order = await db.order.findFirst({
    where: { id: orderId, userId: user.id, status: "PENDING_PAYMENT", paymentMethod: "RAZORPAY" },
  });
  if (!order) return { ok: false, message: "This order cannot be paid anymore." };

  const rzpOrder = await createRazorpayOrder(order.total, order.orderNumber);
  await db.payment.create({
    data: {
      orderId: order.id,
      provider: "razorpay",
      providerOrderId: rzpOrder.id,
      amount: order.total,
      status: "CREATED",
    },
  });

  const shipping = order.shippingAddress as { phone?: string };
  return {
    ok: true,
    orderId: order.id,
    orderNumber: order.orderNumber,
    payment: {
      keyId: process.env.RAZORPAY_KEY_ID!,
      razorpayOrderId: rzpOrder.id,
      amount: order.total,
      currency: "INR",
      name: user.name,
      email: user.email,
      contact: user.phone ?? shipping.phone ?? "",
    },
  };
}

/** Customer-initiated cancellation while the order hasn't shipped. */
export async function cancelMyOrder(orderId: string, reason: string): Promise<{ ok: boolean; message: string }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, message: "Please log in." };

  const order = await db.order.findFirst({ where: { id: orderId, userId: user.id } });
  if (!order) return { ok: false, message: "Order not found." };
  if (!["PENDING_PAYMENT", "CONFIRMED", "PROCESSING"].includes(order.status)) {
    return { ok: false, message: "This order can no longer be cancelled online. Contact support." };
  }

  const { releaseStock } = await import("@/lib/orders");
  await db.$transaction(async (tx) => {
    if (order.status === "PENDING_PAYMENT") {
      await releaseStock(tx, order.id, order.orderNumber);
    } else {
      // stock was committed; return it
      const items = await tx.orderItem.findMany({ where: { orderId: order.id } });
      for (const item of items) {
        const inv = await tx.inventory.findFirst({
          where: { productId: item.productId, variantId: item.variantId },
        });
        if (inv) {
          await tx.inventory.update({
            where: { id: inv.id },
            data: { quantity: { increment: item.quantity } },
          });
          await tx.stockMovement.create({
            data: {
              productId: item.productId,
              variantId: item.variantId,
              warehouseId: inv.warehouseId,
              type: "RETURN",
              quantity: item.quantity,
              reference: order.orderNumber,
              note: "Customer cancellation",
            },
          });
        }
      }
    }
    await tx.order.update({
      where: { id: order.id },
      data: { status: "CANCELLED", cancelledAt: new Date(), cancelReason: reason || "Cancelled by customer" },
    });
    await tx.orderStatusHistory.create({
      data: { orderId: order.id, status: "CANCELLED", note: reason || "Cancelled by customer", actorId: user.id },
    });
  }, { timeout: 20000 });

  await audit({
    actorId: user.id,
    action: "order.cancelled_by_customer",
    entity: "order",
    entityId: order.id,
    meta: { reason },
  });

  return {
    ok: true,
    message:
      order.status === "PENDING_PAYMENT"
        ? "Order cancelled."
        : "Order cancelled. Any captured payment will be refunded by our team.",
  };
}
