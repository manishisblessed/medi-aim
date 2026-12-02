import "server-only";
import { db } from "@/lib/db";
import { generateNumber } from "@/lib/utils";
import { gstBreakup, SELLER_STATE } from "@/lib/pricing";
import { sendOrderEmail } from "@/lib/email";
import { audit } from "@/lib/audit";
import type { Order, OrderStatus, Prisma } from "@prisma/client";

type Tx = Prisma.TransactionClient;

/** Reserve stock for order items across warehouses. Throws if insufficient. */
export async function reserveStock(
  tx: Tx,
  items: { productId: string; variantId: string | null; quantity: number; name: string }[],
  reference: string
): Promise<void> {
  for (const item of items) {
    let remaining = item.quantity;
    const rows = await tx.inventory.findMany({
      where: { productId: item.productId, variantId: item.variantId },
      orderBy: { quantity: "desc" },
    });
    for (const row of rows) {
      if (remaining <= 0) break;
      const free = row.quantity - row.reserved;
      if (free <= 0) continue;
      const take = Math.min(free, remaining);
      // guarded update prevents oversell under concurrency
      const updated = await tx.inventory.updateMany({
        where: { id: row.id, quantity: { gte: row.reserved + take } },
        data: { reserved: { increment: take } },
      });
      if (updated.count === 0) continue;
      remaining -= take;
      await tx.stockMovement.create({
        data: {
          productId: item.productId,
          variantId: item.variantId,
          warehouseId: row.warehouseId,
          type: "RESERVATION",
          quantity: -take,
          reference,
        },
      });
    }
    if (remaining > 0) {
      throw new Error(`Insufficient stock for "${item.name}".`);
    }
  }
}

/** Convert reservations into actual stock deduction (on payment capture / COD confirm). */
export async function commitStock(tx: Tx, orderId: string, orderNumber: string): Promise<void> {
  const items = await tx.orderItem.findMany({ where: { orderId } });
  for (const item of items) {
    let remaining = item.quantity;
    const rows = await tx.inventory.findMany({
      where: { productId: item.productId, variantId: item.variantId, reserved: { gt: 0 } },
      orderBy: { reserved: "desc" },
    });
    for (const row of rows) {
      if (remaining <= 0) break;
      const take = Math.min(row.reserved, remaining);
      await tx.inventory.update({
        where: { id: row.id },
        data: { reserved: { decrement: take }, quantity: { decrement: take } },
      });
      remaining -= take;
      await tx.stockMovement.create({
        data: {
          productId: item.productId,
          variantId: item.variantId,
          warehouseId: row.warehouseId,
          type: "SALE",
          quantity: -take,
          reference: orderNumber,
        },
      });
    }
    // if reservations were lost (e.g. manual adjustment), still deduct from quantity
    if (remaining > 0) {
      const fallback = await tx.inventory.findFirst({
        where: { productId: item.productId, variantId: item.variantId },
        orderBy: { quantity: "desc" },
      });
      if (fallback) {
        await tx.inventory.update({
          where: { id: fallback.id },
          data: { quantity: { decrement: remaining } },
        });
        await tx.stockMovement.create({
          data: {
            productId: item.productId,
            variantId: item.variantId,
            warehouseId: fallback.warehouseId,
            type: "SALE",
            quantity: -remaining,
            reference: orderNumber,
          },
        });
      }
    }
    await tx.product.update({
      where: { id: item.productId },
      data: { soldCount: { increment: item.quantity } },
    });
  }
}

/** Release reserved stock (payment failed / order cancelled before capture). */
export async function releaseStock(tx: Tx, orderId: string, orderNumber: string): Promise<void> {
  const items = await tx.orderItem.findMany({ where: { orderId } });
  for (const item of items) {
    let remaining = item.quantity;
    const rows = await tx.inventory.findMany({
      where: { productId: item.productId, variantId: item.variantId, reserved: { gt: 0 } },
      orderBy: { reserved: "desc" },
    });
    for (const row of rows) {
      if (remaining <= 0) break;
      const take = Math.min(row.reserved, remaining);
      await tx.inventory.update({
        where: { id: row.id },
        data: { reserved: { decrement: take } },
      });
      remaining -= take;
      await tx.stockMovement.create({
        data: {
          productId: item.productId,
          variantId: item.variantId,
          warehouseId: row.warehouseId,
          type: "RELEASE",
          quantity: take,
          reference: orderNumber,
        },
      });
    }
  }
}

/** Create the immutable GST invoice snapshot for a confirmed order. */
export async function createInvoiceForOrder(tx: Tx, orderId: string): Promise<void> {
  const existing = await tx.invoice.findUnique({ where: { orderId } });
  if (existing) return;

  const order = await tx.order.findUniqueOrThrow({
    where: { id: orderId },
    include: { items: true, user: { include: { businessProfile: true } } },
  });

  const shipping = order.shippingAddress as { state?: string; fullName?: string } | null;
  const interState =
    (shipping?.state ?? "").trim().toLowerCase() !== SELLER_STATE.trim().toLowerCase();

  const totalTax = order.taxAmount;
  const { cgst, sgst, igst } = gstBreakup(totalTax, interState);

  await tx.invoice.create({
    data: {
      invoiceNumber: generateNumber("INV"),
      orderId: order.id,
      sellerDetails: {
        name: "ALL INDIA MEDITAC ENTERPRISES PRIVATE LIMITED",
        state: SELLER_STATE,
        gstin: process.env.STORE_GSTIN ?? "",
      },
      buyerDetails: {
        name: shipping?.fullName ?? order.user.name,
        email: order.user.email,
        gstin: order.user.businessProfile?.gstin ?? null,
        businessName: order.user.businessProfile?.businessName ?? null,
        address: order.shippingAddress as Prisma.InputJsonValue,
      },
      lineItems: order.items.map((i) => ({
        name: i.name,
        sku: i.sku,
        hsnCode: i.hsnCode,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
        gstRate: i.gstRate,
        gstAmount: i.gstAmount,
        lineTotal: i.lineTotal,
      })) as Prisma.InputJsonValue,
      subtotal: order.subtotal,
      discount: order.discount,
      cgst,
      sgst,
      igst,
      shipping: order.shippingCharge,
      total: order.total,
      placeOfSupply: shipping?.state ?? null,
    },
  });
}

/** Idempotently mark a payment captured and confirm the order. Safe to call from both the verify endpoint and the webhook. */
export async function finalizePaidOrder(params: {
  paymentDbId: string;
  providerPaymentId: string;
  method?: string | null;
  actor?: string;
}): Promise<{ order: Order; alreadyProcessed: boolean }> {
  const result = await db.$transaction(async (tx) => {
    const payment = await tx.payment.findUniqueOrThrow({
      where: { id: params.paymentDbId },
      include: { order: true },
    });

    if (payment.status === "CAPTURED") {
      return { order: payment.order, alreadyProcessed: true };
    }

    await tx.payment.update({
      where: { id: payment.id },
      data: {
        status: "CAPTURED",
        providerPaymentId: params.providerPaymentId,
        method: params.method ?? payment.method,
        capturedAt: new Date(),
      },
    });

    const order = await tx.order.update({
      where: { id: payment.orderId },
      data: { status: "CONFIRMED" },
    });
    await tx.orderStatusHistory.create({
      data: { orderId: order.id, status: "CONFIRMED", note: "Payment captured" },
    });

    await commitStock(tx, order.id, order.orderNumber);
    await createInvoiceForOrder(tx, order.id);

    if (order.couponCode) {
      await tx.coupon.updateMany({
        where: { code: order.couponCode },
        data: { usedCount: { increment: 1 } },
      });
    }

    return { order, alreadyProcessed: false };
  }, { timeout: 20000 });

  if (!result.alreadyProcessed) {
    const user = await db.user.findUnique({ where: { id: result.order.userId } });
    if (user) {
      await sendOrderEmail(
        user.email,
        result.order.orderNumber,
        "Order confirmed",
        "Your payment was received and your order is confirmed. We will notify you when it ships."
      );
      await db.notification.create({
        data: {
          userId: user.id,
          type: "ORDER_UPDATE",
          title: `Order ${result.order.orderNumber} confirmed`,
          body: "Payment received — your order is being processed.",
          href: `/account/orders/${result.order.id}`,
        },
      });
    }
    await audit({
      actorId: params.actor ?? null,
      action: "order.payment_captured",
      entity: "order",
      entityId: result.order.id,
      meta: { providerPaymentId: params.providerPaymentId },
    });
  }

  return result;
}

/** Confirm a COD order: commit stock, create invoice, notify. */
export async function finalizeCodOrder(orderId: string): Promise<Order> {
  const order = await db.$transaction(async (tx) => {
    const order = await tx.order.update({
      where: { id: orderId },
      data: { status: "CONFIRMED" },
    });
    await tx.orderStatusHistory.create({
      data: { orderId, status: "CONFIRMED", note: "COD order placed" },
    });
    await commitStock(tx, orderId, order.orderNumber);
    await createInvoiceForOrder(tx, orderId);
    if (order.couponCode) {
      await tx.coupon.updateMany({
        where: { code: order.couponCode },
        data: { usedCount: { increment: 1 } },
      });
    }
    return order;
  }, { timeout: 20000 });

  const user = await db.user.findUnique({ where: { id: order.userId } });
  if (user) {
    await sendOrderEmail(
      user.email,
      order.orderNumber,
      "Order placed",
      "Your Cash-on-Delivery order has been placed. Keep the amount ready at delivery."
    );
  }
  return order;
}

export const ORDER_FLOW: OrderStatus[] = [
  "PENDING_PAYMENT",
  "CONFIRMED",
  "PROCESSING",
  "PACKED",
  "SHIPPED",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
];

/** Which statuses an admin may move an order to from its current status. */
export function allowedTransitions(current: OrderStatus): OrderStatus[] {
  switch (current) {
    case "PENDING_PAYMENT":
      return ["CONFIRMED", "CANCELLED"];
    case "CONFIRMED":
      return ["PROCESSING", "PACKED", "CANCELLED"];
    case "PROCESSING":
      return ["PACKED", "CANCELLED"];
    case "PACKED":
      return ["SHIPPED", "CANCELLED"];
    case "SHIPPED":
      return ["OUT_FOR_DELIVERY", "DELIVERED", "RETURNED"];
    case "OUT_FOR_DELIVERY":
      return ["DELIVERED", "RETURNED"];
    case "DELIVERED":
      return ["RETURNED"];
    case "RETURNED":
      return ["REFUNDED"];
    default:
      return [];
  }
}
