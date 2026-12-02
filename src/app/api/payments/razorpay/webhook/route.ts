import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { verifyWebhookSignature } from "@/lib/payments/razorpay";
import { finalizePaidOrder } from "@/lib/orders";
import type { Prisma } from "@prisma/client";

export const dynamic = "force-dynamic";

interface RazorpayWebhookBody {
  event: string;
  payload?: {
    payment?: {
      entity?: {
        id: string;
        order_id: string;
        method?: string;
        error_description?: string;
      };
    };
    refund?: {
      entity?: { id: string; payment_id: string; amount: number; status: string };
    };
  };
}

export async function POST(req: Request) {
  const rawBody = await req.text();
  const signature = req.headers.get("x-razorpay-signature") ?? "";
  const eventId = req.headers.get("x-razorpay-event-id") ?? "";

  const verified = verifyWebhookSignature(rawBody, signature);

  let body: RazorpayWebhookBody;
  try {
    body = JSON.parse(rawBody) as RazorpayWebhookBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (!verified) {
    // Log the attempt but never process it
    await db.paymentWebhook
      .create({
        data: {
          provider: "razorpay",
          eventId: eventId || `unverified_${Date.now()}`,
          eventType: body.event ?? "unknown",
          payload: body as unknown as Prisma.InputJsonValue,
          signature,
          verified: false,
          error: "Signature verification failed",
        },
      })
      .catch(() => {});
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  if (!eventId) {
    return NextResponse.json({ error: "Missing event id" }, { status: 400 });
  }

  // Idempotency: unique eventId — second delivery becomes a no-op
  let webhookRowId: string;
  try {
    const row = await db.paymentWebhook.create({
      data: {
        provider: "razorpay",
        eventId,
        eventType: body.event,
        payload: body as unknown as Prisma.InputJsonValue,
        signature,
        verified: true,
      },
    });
    webhookRowId = row.id;
  } catch {
    // duplicate delivery
    return NextResponse.json({ status: "already_received" });
  }

  try {
    switch (body.event) {
      case "payment.captured": {
        const entity = body.payload?.payment?.entity;
        if (entity?.order_id) {
          const payment = await db.payment.findUnique({
            where: { providerOrderId: entity.order_id },
          });
          if (payment) {
            await finalizePaidOrder({
              paymentDbId: payment.id,
              providerPaymentId: entity.id,
              method: entity.method ?? null,
              actor: "webhook",
            });
          }
        }
        break;
      }
      case "payment.failed": {
        const entity = body.payload?.payment?.entity;
        if (entity?.order_id) {
          await db.payment.updateMany({
            where: { providerOrderId: entity.order_id, status: { in: ["CREATED", "AUTHORIZED"] } },
            data: { status: "FAILED", failureReason: entity.error_description ?? "Payment failed" },
          });
        }
        break;
      }
      case "refund.processed": {
        const entity = body.payload?.refund?.entity;
        if (entity?.id) {
          await db.refund.updateMany({
            where: { providerRefundId: entity.id },
            data: { status: "PROCESSED", processedAt: new Date() },
          });
        }
        break;
      }
      default:
        break;
    }

    await db.paymentWebhook.update({
      where: { id: webhookRowId },
      data: { processed: true },
    });
  } catch (err) {
    await db.paymentWebhook.update({
      where: { id: webhookRowId },
      data: { error: err instanceof Error ? err.message : "processing failed" },
    });
    // 500 asks Razorpay to retry
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }

  return NextResponse.json({ status: "ok" });
}
