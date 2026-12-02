"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { generateNumber } from "@/lib/utils";
import { reserveStock } from "@/lib/orders";
import { splitGst } from "@/lib/pricing";
import { audit } from "@/lib/audit";
import type { ActionState } from "@/lib/actions/auth";

const rfqSchema = z.object({
  message: z.string().trim().max(2000).optional().or(z.literal("")),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.coerce.number().int().min(1).max(100000),
        askedPrice: z.coerce.number().nonnegative().optional(),
      })
    )
    .min(1, "Add at least one product"),
});

async function requireB2BUser() {
  const user = await getCurrentUser();
  if (!user || user.role !== "B2B_CUSTOMER") return null;
  return user;
}

export async function createQuotation(input: {
  message?: string;
  items: { productId: string; quantity: number; askedPrice?: number }[];
}): Promise<ActionState & { quoteId?: string }> {
  const user = await requireB2BUser();
  if (!user) return { ok: false, message: "Only business accounts can request quotations." };
  if (user.businessProfile?.status !== "APPROVED") {
    return { ok: false, message: "Your business account must be approved before sending RFQs." };
  }

  const parsed = rfqSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message };

  const products = await db.product.findMany({
    where: { id: { in: parsed.data.items.map((i) => i.productId) }, status: "ACTIVE" },
    select: { id: true },
  });
  const validIds = new Set(products.map((p) => p.id));
  const items = parsed.data.items.filter((i) => validIds.has(i.productId));
  if (items.length === 0) return { ok: false, message: "No valid products in the request." };

  const quote = await db.quotation.create({
    data: {
      quoteNumber: generateNumber("RFQ"),
      userId: user.id,
      status: "REQUESTED",
      message: parsed.data.message || null,
      items: {
        create: items.map((i) => ({
          productId: i.productId,
          quantity: i.quantity,
          askedPrice: i.askedPrice ? Math.round(i.askedPrice * 100) : null,
        })),
      },
    },
  });

  await audit({
    actorId: user.id,
    action: "quotation.created",
    entity: "quotation",
    entityId: quote.id,
    meta: { quoteNumber: quote.quoteNumber, items: items.length },
  });

  revalidatePath("/b2b/dashboard");
  return { ok: true, message: `RFQ ${quote.quoteNumber} submitted — we'll respond shortly.`, quoteId: quote.id };
}

/** Accept a quoted RFQ → creates a B2B order at the quoted prices. */
export async function acceptQuotation(
  quotationId: string,
  addressId: string
): Promise<{ ok: boolean; message?: string; orderId?: string }> {
  const user = await requireB2BUser();
  if (!user) return { ok: false, message: "Please log in with your business account." };

  const quote = await db.quotation.findFirst({
    where: { id: quotationId, userId: user.id },
    include: { items: { include: { product: true } } },
  });
  if (!quote) return { ok: false, message: "Quotation not found." };
  if (quote.status !== "QUOTED") return { ok: false, message: "This quotation is not ready to order." };
  if (quote.validUntil && quote.validUntil < new Date()) {
    await db.quotation.update({ where: { id: quote.id }, data: { status: "EXPIRED" } });
    return { ok: false, message: "This quotation has expired. Please request a fresh quote." };
  }

  const address = await db.address.findFirst({ where: { id: addressId, userId: user.id } });
  if (!address) return { ok: false, message: "Select a valid delivery address." };

  const lines = quote.items
    .filter((i) => i.quotedPrice !== null)
    .map((i) => ({
      product: i.product,
      quantity: i.quantity,
      unitPrice: i.quotedPrice!,
    }));
  if (lines.length === 0) return { ok: false, message: "This quotation has no priced items." };

  const orderNumber = generateNumber("AIM");
  let taxTotal = 0;
  let subtotal = 0;
  const itemRows = lines.map((l) => {
    const lineTotal = l.unitPrice * l.quantity;
    const { tax } = splitGst(lineTotal, l.product.gstRate);
    taxTotal += tax;
    subtotal += lineTotal;
    return {
      productId: l.product.id,
      variantId: null as string | null,
      name: l.product.name,
      sku: l.product.sku,
      imageUrl: null as string | null,
      unitPrice: l.unitPrice,
      mrp: l.product.mrp,
      gstRate: l.product.gstRate,
      gstAmount: tax,
      hsnCode: l.product.hsnCode,
      quantity: l.quantity,
      lineTotal,
    };
  });

  try {
    const order = await db.$transaction(async (tx) => {
      await reserveStock(
        tx,
        lines.map((l) => ({
          productId: l.product.id,
          variantId: null,
          quantity: l.quantity,
          name: l.product.name,
        })),
        orderNumber
      );

      const order = await tx.order.create({
        data: {
          orderNumber,
          userId: user.id,
          channel: "B2B",
          status: "PENDING_PAYMENT",
          paymentMethod: "RAZORPAY",
          subtotal,
          taxAmount: taxTotal,
          shippingCharge: 0,
          total: subtotal,
          shippingAddress: {
            label: address.label,
            fullName: address.fullName,
            phone: address.phone,
            line1: address.line1,
            line2: address.line2,
            city: address.city,
            state: address.state,
            pincode: address.pincode,
            country: address.country,
          },
          quotationId: quote.id,
          items: { create: itemRows },
        },
      });
      await tx.orderStatusHistory.create({
        data: { orderId: order.id, status: "PENDING_PAYMENT", note: `Created from ${quote.quoteNumber}` },
      });
      await tx.quotation.update({ where: { id: quote.id }, data: { status: "CONVERTED" } });
      return order;
    }, { timeout: 20000 });

    await audit({
      actorId: user.id,
      action: "quotation.accepted",
      entity: "quotation",
      entityId: quote.id,
      meta: { orderNumber },
    });

    revalidatePath("/b2b/dashboard");
    return { ok: true, orderId: order.id, message: `Order ${orderNumber} created — complete payment to confirm.` };
  } catch (err) {
    const message =
      err instanceof Error && err.message.startsWith("Insufficient stock")
        ? err.message
        : "Could not convert the quotation. Please contact support.";
    return { ok: false, message };
  }
}

export async function declineQuotation(quotationId: string): Promise<{ ok: boolean; message?: string }> {
  const user = await requireB2BUser();
  if (!user) return { ok: false, message: "Please log in." };
  const updated = await db.quotation.updateMany({
    where: { id: quotationId, userId: user.id, status: { in: ["REQUESTED", "UNDER_REVIEW", "QUOTED"] } },
    data: { status: "REJECTED" },
  });
  revalidatePath("/b2b/dashboard");
  return updated.count > 0
    ? { ok: true, message: "Quotation declined." }
    : { ok: false, message: "Quotation not found." };
}
