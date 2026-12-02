"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { canAccessArea } from "@/lib/auth/rbac";
import { allowedTransitions, releaseStock, commitStock, createInvoiceForOrder } from "@/lib/orders";
import { createRazorpayRefund, razorpayConfigured } from "@/lib/payments/razorpay";
import { getShippingProvider } from "@/lib/shipping/shiprocket";
import { sendOrderEmail } from "@/lib/email";
import { audit } from "@/lib/audit";
import type { ActionState } from "@/lib/actions/auth";
import type { OrderStatus } from "@prisma/client";

async function requireOrderStaff() {
  const user = await getCurrentUser();
  if (!user || !canAccessArea(user.role, "orders")) return null;
  return user;
}

const STATUS_MESSAGES: Partial<Record<OrderStatus, { title: string; body: string }>> = {
  CONFIRMED: { title: "Order confirmed", body: "Your order has been confirmed and will be processed shortly." },
  PROCESSING: { title: "Order processing", body: "Your order is being prepared." },
  PACKED: { title: "Order packed", body: "Your order is packed and awaiting dispatch." },
  SHIPPED: { title: "Order shipped", body: "Your order is on its way! Track it from your orders page." },
  OUT_FOR_DELIVERY: { title: "Out for delivery", body: "Your order is out for delivery today." },
  DELIVERED: { title: "Order delivered", body: "Your order has been delivered. Thank you for shopping with us!" },
  CANCELLED: { title: "Order cancelled", body: "Your order has been cancelled." },
};

export async function updateOrderStatus(
  orderId: string,
  nextStatus: OrderStatus,
  note?: string
): Promise<ActionState> {
  const user = await requireOrderStaff();
  if (!user) return { ok: false, message: "Not authorized." };

  const order = await db.order.findUnique({
    where: { id: orderId },
    include: { user: { select: { id: true, email: true } } },
  });
  if (!order) return { ok: false, message: "Order not found." };

  const allowed = allowedTransitions(order.status);
  if (!allowed.includes(nextStatus)) {
    return { ok: false, message: `Cannot move from ${order.status} to ${nextStatus}.` };
  }

  await db.$transaction(async (tx) => {
    if (nextStatus === "CANCELLED") {
      if (order.status === "PENDING_PAYMENT") {
        await releaseStock(tx, order.id, order.orderNumber);
      } else {
        // committed stock returns to inventory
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
                note: "Admin cancellation",
                actorId: user.id,
              },
            });
          }
        }
      }
    }

    if (nextStatus === "CONFIRMED" && order.status === "PENDING_PAYMENT") {
      // manual confirmation (e.g. offline/NEFT payment) — commit stock + invoice
      await commitStock(tx, order.id, order.orderNumber);
      await createInvoiceForOrder(tx, order.id);
      await tx.payment.updateMany({
        where: { orderId: order.id, status: "CREATED" },
        data: { status: "CAPTURED", capturedAt: new Date(), method: "manual" },
      });
    }

    await tx.order.update({
      where: { id: order.id },
      data: {
        status: nextStatus,
        ...(nextStatus === "CANCELLED" ? { cancelledAt: new Date(), cancelReason: note || "Cancelled by admin" } : {}),
        ...(nextStatus === "DELIVERED" ? { deliveredAt: new Date() } : {}),
      },
    });
    await tx.orderStatusHistory.create({
      data: { orderId: order.id, status: nextStatus, note: note || null, actorId: user.id },
    });
    if (nextStatus === "DELIVERED") {
      await createInvoiceForOrder(tx, order.id);
      // COD payment is collected at delivery
      await tx.payment.updateMany({
        where: { orderId: order.id, provider: "cod", status: "CREATED" },
        data: { status: "CAPTURED", capturedAt: new Date() },
      });
    }
  }, { timeout: 20000 });

  const msg = STATUS_MESSAGES[nextStatus];
  if (msg) {
    await sendOrderEmail(order.user.email, order.orderNumber, msg.title, msg.body);
    await db.notification.create({
      data: {
        userId: order.user.id,
        type: "ORDER_UPDATE",
        title: `${msg.title} — ${order.orderNumber}`,
        body: msg.body,
        href: `/account/orders/${order.id}`,
      },
    });
  }

  await audit({
    actorId: user.id,
    action: "order.status_change",
    entity: "order",
    entityId: order.id,
    meta: { from: order.status, to: nextStatus, note },
  });

  revalidatePath(`/admin/orders/${orderId}`);
  revalidatePath("/admin/orders");
  return { ok: true, message: `Order moved to ${nextStatus.replaceAll("_", " ")}.` };
}

// ── Shipments ─────────────────────────────────────────────────
const shipmentSchema = z.object({
  courierName: z.string().trim().min(2).max(80),
  awbCode: z.string().trim().min(4).max(40),
  trackingUrl: z.string().trim().url().optional().or(z.literal("")),
});

export async function createManualShipment(
  orderId: string,
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const user = await requireOrderStaff();
  if (!user) return { ok: false, message: "Not authorized." };

  const parsed = shipmentSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, errors: parsed.error.flatten().fieldErrors };

  const order = await db.order.findUnique({ where: { id: orderId } });
  if (!order) return { ok: false, message: "Order not found." };
  if (!["CONFIRMED", "PROCESSING", "PACKED"].includes(order.status)) {
    return { ok: false, message: "Order must be confirmed/packed before shipping." };
  }

  await db.$transaction([
    db.shipment.create({
      data: {
        orderId,
        provider: "manual",
        courierName: parsed.data.courierName,
        awbCode: parsed.data.awbCode,
        trackingUrl: parsed.data.trackingUrl || null,
        status: "IN_TRANSIT",
        shippedAt: new Date(),
      },
    }),
    db.order.update({ where: { id: orderId }, data: { status: "SHIPPED" } }),
    db.orderStatusHistory.create({
      data: {
        orderId,
        status: "SHIPPED",
        note: `Shipped via ${parsed.data.courierName} — AWB ${parsed.data.awbCode}`,
        actorId: user.id,
      },
    }),
  ]);

  const customer = await db.user.findUnique({ where: { id: order.userId } });
  if (customer) {
    await sendOrderEmail(
      customer.email,
      order.orderNumber,
      "Order shipped",
      `Your order is on its way via ${parsed.data.courierName}. AWB: ${parsed.data.awbCode}.`
    );
  }

  await audit({
    actorId: user.id,
    action: "shipment.create_manual",
    entity: "order",
    entityId: orderId,
    meta: { awb: parsed.data.awbCode, courier: parsed.data.courierName },
  });
  revalidatePath(`/admin/orders/${orderId}`);
  return { ok: true, message: "Shipment created and order marked SHIPPED." };
}

export async function createShiprocketShipment(orderId: string): Promise<ActionState> {
  const user = await requireOrderStaff();
  if (!user) return { ok: false, message: "Not authorized." };

  const provider = getShippingProvider();
  if (!provider.isConfigured()) {
    return { ok: false, message: "Shiprocket is not configured — add credentials in .env or create a manual shipment." };
  }

  const order = await db.order.findUnique({
    where: { id: orderId },
    include: { items: true },
  });
  if (!order) return { ok: false, message: "Order not found." };
  if (!["CONFIRMED", "PROCESSING", "PACKED"].includes(order.status)) {
    return { ok: false, message: "Order must be confirmed/packed before shipping." };
  }

  const addr = order.shippingAddress as {
    fullName?: string; phone?: string; line1?: string; line2?: string | null;
    city?: string; state?: string; pincode?: string; country?: string;
  };

  try {
    const products = await db.product.findMany({
      where: { id: { in: order.items.map((i) => i.productId) } },
      select: { id: true, weightGrams: true },
    });
    const weightKg =
      order.items.reduce((n, i) => {
        const w = products.find((p) => p.id === i.productId)?.weightGrams ?? 500;
        return n + (w * i.quantity) / 1000;
      }, 0) || 0.5;

    const result = await provider.createShipment({
      orderNumber: order.orderNumber,
      orderDate: order.createdAt.toISOString().slice(0, 10),
      pickupLocation: process.env.SHIPROCKET_PICKUP_LOCATION ?? "Primary",
      billing: {
        name: addr.fullName ?? "Customer",
        phone: addr.phone ?? "",
        address: [addr.line1, addr.line2].filter(Boolean).join(", "),
        city: addr.city ?? "",
        state: addr.state ?? "",
        pincode: addr.pincode ?? "",
        country: addr.country ?? "India",
      },
      items: order.items.map((i) => ({
        name: i.name,
        sku: i.sku,
        units: i.quantity,
        sellingPrice: Math.round(i.unitPrice / 100),
      })),
      paymentMethod: order.paymentMethod === "COD" ? "COD" : "Prepaid",
      subTotal: Math.round(order.total / 100),
      weightKg: Math.max(weightKg, 0.1),
      lengthCm: 20,
      widthCm: 15,
      heightCm: 10,
    });

    await db.$transaction([
      db.shipment.create({
        data: {
          orderId,
          provider: "shiprocket",
          providerOrderId: result.providerOrderId,
          providerShipmentId: result.providerShipmentId,
          awbCode: result.awbCode ?? null,
          courierName: result.courierName ?? null,
          labelUrl: result.labelUrl ?? null,
          status: result.awbCode ? "PICKUP_SCHEDULED" : "PENDING",
        },
      }),
      db.orderStatusHistory.create({
        data: {
          orderId,
          status: order.status,
          note: `Shiprocket order ${result.providerOrderId} created${result.awbCode ? ` — AWB ${result.awbCode}` : ""}`,
          actorId: user.id,
        },
      }),
    ]);

    await audit({
      actorId: user.id,
      action: "shipment.create_shiprocket",
      entity: "order",
      entityId: orderId,
      meta: { providerOrderId: result.providerOrderId },
    });
    revalidatePath(`/admin/orders/${orderId}`);
    return { ok: true, message: `Shiprocket shipment created (${result.providerOrderId}).` };
  } catch (err) {
    console.error("[shiprocket] create failed:", err);
    return { ok: false, message: "Shiprocket API call failed — check credentials/pickup location, or ship manually." };
  }
}

// ── Refunds ───────────────────────────────────────────────────
export async function createRefund(
  orderId: string,
  amountRupees: number,
  reason: string
): Promise<ActionState> {
  const user = await requireOrderStaff();
  if (!user) return { ok: false, message: "Not authorized." };

  const amount = Math.round(amountRupees * 100);
  if (amount <= 0) return { ok: false, message: "Enter a valid refund amount." };

  const order = await db.order.findUnique({
    where: { id: orderId },
    include: { payments: { where: { status: "CAPTURED" }, orderBy: { createdAt: "desc" } }, refunds: true },
  });
  if (!order) return { ok: false, message: "Order not found." };

  const captured = order.payments[0];
  const alreadyRefunded = order.refunds.reduce((n, r) => (r.status !== "FAILED" ? n + r.amount : n), 0);
  if (amount + alreadyRefunded > order.total) {
    return { ok: false, message: "Refund exceeds the order total." };
  }

  let providerRefundId: string | null = null;
  let status: "PENDING" | "PROCESSED" = "PENDING";

  if (captured?.provider === "razorpay" && captured.providerPaymentId && razorpayConfigured()) {
    try {
      const refund = await createRazorpayRefund(captured.providerPaymentId, amount);
      providerRefundId = String(refund.id);
      status = "PENDING"; // webhook flips to PROCESSED
    } catch (err) {
      console.error("[refund] razorpay refund failed:", err);
      return { ok: false, message: "Razorpay refund API failed — check the gateway dashboard." };
    }
  } else {
    // COD/manual — record for bank transfer processing
    status = "PENDING";
  }

  await db.$transaction(async (tx) => {
    await tx.refund.create({
      data: {
        orderId,
        paymentId: captured?.id ?? null,
        providerRefundId,
        amount,
        reason,
        status,
        createdById: user.id,
      },
    });
    const totalAfter = alreadyRefunded + amount;
    if (captured) {
      await tx.payment.update({
        where: { id: captured.id },
        data: { status: totalAfter >= order.total ? "REFUNDED" : "PARTIALLY_REFUNDED" },
      });
    }
    if (totalAfter >= order.total && ["CANCELLED", "RETURNED"].includes(order.status)) {
      await tx.order.update({ where: { id: orderId }, data: { status: "REFUNDED" } });
      await tx.orderStatusHistory.create({
        data: { orderId, status: "REFUNDED", note: reason, actorId: user.id },
      });
    }
  });

  await audit({
    actorId: user.id,
    action: "refund.create",
    entity: "order",
    entityId: orderId,
    meta: { amount, reason, providerRefundId },
  });
  revalidatePath(`/admin/orders/${orderId}`);
  return { ok: true, message: providerRefundId ? "Refund initiated via Razorpay." : "Refund recorded — process the bank transfer manually." };
}

export async function saveAdminNote(orderId: string, note: string): Promise<ActionState> {
  const user = await requireOrderStaff();
  if (!user) return { ok: false, message: "Not authorized." };
  await db.order.update({ where: { id: orderId }, data: { adminNote: note.slice(0, 1000) } });
  revalidatePath(`/admin/orders/${orderId}`);
  return { ok: true, message: "Note saved." };
}
