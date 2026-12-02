"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { canAccessArea } from "@/lib/auth/rbac";
import { audit } from "@/lib/audit";
import { sendEmail } from "@/lib/email";
import type { ActionState } from "@/lib/actions/auth";

async function requireCustomerStaff(area: "customers" | "b2b" = "customers") {
  const user = await getCurrentUser();
  if (!user || !canAccessArea(user.role, area)) return null;
  return user;
}

export async function setCustomerStatus(
  userId: string,
  status: "ACTIVE" | "SUSPENDED"
): Promise<ActionState> {
  const staff = await requireCustomerStaff();
  if (!staff) return { ok: false, message: "Not authorized." };

  const target = await db.user.findUnique({ where: { id: userId } });
  if (!target) return { ok: false, message: "Customer not found." };
  if (!["B2C_CUSTOMER", "B2B_CUSTOMER"].includes(target.role)) {
    return { ok: false, message: "Only customer accounts can be changed here." };
  }

  await db.user.update({ where: { id: userId }, data: { status } });
  await audit({
    actorId: staff.id,
    action: status === "SUSPENDED" ? "customer.suspend" : "customer.activate",
    entity: "user",
    entityId: userId,
  });
  revalidatePath("/admin/customers");
  revalidatePath(`/admin/customers/${userId}`);
  return { ok: true, message: status === "SUSPENDED" ? "Account suspended." : "Account activated." };
}

// ── B2B approval ──────────────────────────────────────────────
export async function reviewB2BApplication(
  profileId: string,
  decision: "APPROVED" | "REJECTED" | "SUSPENDED",
  reason?: string
): Promise<ActionState> {
  const staff = await requireCustomerStaff("b2b");
  if (!staff) return { ok: false, message: "Not authorized." };

  const profile = await db.businessProfile.findUnique({
    where: { id: profileId },
    include: { user: { select: { id: true, email: true, name: true } } },
  });
  if (!profile) return { ok: false, message: "Application not found." };

  await db.businessProfile.update({
    where: { id: profileId },
    data: {
      status: decision,
      rejectionReason: decision === "REJECTED" ? reason || "Verification failed" : null,
      ...(decision === "APPROVED" ? { approvedAt: new Date(), approvedById: staff.id } : {}),
    },
  });

  const messages = {
    APPROVED: {
      subject: "Your business account is approved 🎉",
      body: `Congratulations! ${profile.businessName} is now verified. Wholesale pricing, bulk slabs and RFQs are unlocked on your account.`,
    },
    REJECTED: {
      subject: "Update on your business account application",
      body: `We could not verify your business details. Reason: ${reason || "verification failed"}. Reply to this email or contact support to resolve it.`,
    },
    SUSPENDED: {
      subject: "Your business account has been suspended",
      body: `Access to wholesale purchasing for ${profile.businessName} has been suspended. Contact support for details.`,
    },
  } as const;

  await sendEmail({
    to: profile.user.email,
    subject: messages[decision].subject,
    html: `<p>Hi ${profile.user.name},</p><p>${messages[decision].body}</p><p>— All India Meditac</p>`,
    text: messages[decision].body,
  });
  await db.notification.create({
    data: {
      userId: profile.user.id,
      type: "B2B",
      title: messages[decision].subject,
      body: messages[decision].body,
      href: "/b2b/dashboard",
    },
  });

  await audit({
    actorId: staff.id,
    action: `b2b.${decision.toLowerCase()}`,
    entity: "business_profile",
    entityId: profileId,
    meta: { businessName: profile.businessName, reason },
  });

  revalidatePath("/admin/b2b");
  return { ok: true, message: `Application ${decision.toLowerCase()}.` };
}

// ── Customer-specific pricing ─────────────────────────────────
export async function setNegotiatedPrice(input: {
  userId: string;
  productId: string;
  priceRupees: number;
  minQty?: number;
  note?: string;
}): Promise<ActionState> {
  const staff = await requireCustomerStaff("b2b");
  if (!staff) return { ok: false, message: "Not authorized." };

  const parsed = z
    .object({
      userId: z.string().min(1),
      productId: z.string().min(1),
      priceRupees: z.coerce.number().positive(),
      minQty: z.coerce.number().int().min(1).default(1),
      note: z.string().max(200).optional(),
    })
    .safeParse(input);
  if (!parsed.success) return { ok: false, message: "Invalid price data." };

  await db.b2BPriceList.upsert({
    where: { userId_productId: { userId: parsed.data.userId, productId: parsed.data.productId } },
    create: {
      userId: parsed.data.userId,
      productId: parsed.data.productId,
      price: Math.round(parsed.data.priceRupees * 100),
      minQty: parsed.data.minQty,
      note: parsed.data.note || null,
    },
    update: {
      price: Math.round(parsed.data.priceRupees * 100),
      minQty: parsed.data.minQty,
      note: parsed.data.note || null,
    },
  });

  await audit({
    actorId: staff.id,
    action: "b2b.price_set",
    entity: "b2b_price_list",
    meta: parsed.data,
  });
  revalidatePath(`/admin/customers/${parsed.data.userId}`);
  return { ok: true, message: "Negotiated price saved." };
}

export async function removeNegotiatedPrice(userId: string, productId: string): Promise<ActionState> {
  const staff = await requireCustomerStaff("b2b");
  if (!staff) return { ok: false, message: "Not authorized." };
  await db.b2BPriceList.deleteMany({ where: { userId, productId } });
  revalidatePath(`/admin/customers/${userId}`);
  return { ok: true, message: "Negotiated price removed." };
}

// ── RFQ response ──────────────────────────────────────────────
export async function respondToQuotation(input: {
  quotationId: string;
  items: { itemId: string; quotedPriceRupees: number }[];
  adminNote?: string;
  validDays?: number;
}): Promise<ActionState> {
  const staff = await requireCustomerStaff("b2b");
  if (!staff) return { ok: false, message: "Not authorized." };

  const parsed = z
    .object({
      quotationId: z.string().min(1),
      items: z
        .array(z.object({ itemId: z.string().min(1), quotedPriceRupees: z.coerce.number().positive() }))
        .min(1),
      adminNote: z.string().max(1000).optional(),
      validDays: z.coerce.number().int().min(1).max(90).default(14),
    })
    .safeParse(input);
  if (!parsed.success) return { ok: false, message: "Enter a valid quoted price for every line." };

  const quote = await db.quotation.findUnique({
    where: { id: parsed.data.quotationId },
    include: { items: true, user: { select: { id: true, email: true, name: true } } },
  });
  if (!quote) return { ok: false, message: "Quotation not found." };
  if (!["REQUESTED", "UNDER_REVIEW", "QUOTED"].includes(quote.status)) {
    return { ok: false, message: "This quotation can no longer be updated." };
  }

  let total = 0;
  await db.$transaction(async (tx) => {
    for (const line of parsed.data.items) {
      const item = quote.items.find((i) => i.id === line.itemId);
      if (!item) continue;
      const paise = Math.round(line.quotedPriceRupees * 100);
      total += paise * item.quantity;
      await tx.quotationItem.update({
        where: { id: line.itemId },
        data: { quotedPrice: paise },
      });
    }
    await tx.quotation.update({
      where: { id: quote.id },
      data: {
        status: "QUOTED",
        adminNote: parsed.data.adminNote || null,
        quotedTotal: total,
        validUntil: new Date(Date.now() + parsed.data.validDays * 24 * 60 * 60 * 1000),
      },
    });
  });

  await sendEmail({
    to: quote.user.email,
    subject: `Your quotation ${quote.quoteNumber} is ready`,
    text: `Your quotation is ready. Log in to your business dashboard to review and order.`,
    html: `<p>Hi ${quote.user.name},</p><p>Your quotation <b>${quote.quoteNumber}</b> is ready. Log in to your business dashboard to review and place the order.</p>`,
  });
  await db.notification.create({
    data: {
      userId: quote.user.id,
      type: "B2B",
      title: `Quotation ${quote.quoteNumber} ready`,
      body: "Review the quoted prices and place your order from the business dashboard.",
      href: "/b2b/dashboard",
    },
  });

  await audit({
    actorId: staff.id,
    action: "quotation.respond",
    entity: "quotation",
    entityId: quote.id,
    meta: { total, validDays: parsed.data.validDays },
  });
  revalidatePath("/admin/quotes");
  return { ok: true, message: "Quotation sent to the customer." };
}
