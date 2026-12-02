import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ArrowLeft, Check, FileText, ImageOff, MapPin, Truck } from "lucide-react";
import { requireUser } from "@/lib/auth/rbac";
import { db } from "@/lib/db";
import { formatINR, formatDateTime, cn } from "@/lib/utils";
import { ORDER_FLOW } from "@/lib/orders";
import { OrderStatusBadge, PaymentStatusBadge, ShipmentStatusBadge } from "@/components/order-status-badge";
import { CancelOrderButton, RetryPaymentButton } from "./order-actions";

export const metadata: Metadata = { title: "Order details" };
export const dynamic = "force-dynamic";

interface AddressSnapshot {
  fullName?: string;
  phone?: string;
  line1?: string;
  line2?: string | null;
  landmark?: string | null;
  city?: string;
  state?: string;
  pincode?: string;
}

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser("/account/orders");
  const { id } = await params;

  const order = await db.order.findFirst({
    where: { id, userId: user.id },
    include: {
      items: true,
      payments: { orderBy: { createdAt: "desc" } },
      shipments: { orderBy: { createdAt: "desc" } },
      invoice: { select: { invoiceNumber: true } },
      statusHistory: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!order) notFound();

  const addr = order.shippingAddress as AddressSnapshot;
  const currentStepIndex = ORDER_FLOW.indexOf(order.status);
  const isCancelled = ["CANCELLED", "RETURNED", "REFUNDED"].includes(order.status);
  const canCancel = ["PENDING_PAYMENT", "CONFIRMED", "PROCESSING"].includes(order.status);
  const canRetryPayment = order.status === "PENDING_PAYMENT" && order.paymentMethod === "RAZORPAY";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/account/orders"
            className="group inline-flex items-center gap-1.5 text-xs font-bold text-slate-400 transition-colors hover:text-brand-700"
          >
            <ArrowLeft className="size-3.5 transition-transform group-hover:-translate-x-0.5" /> All orders
          </Link>
          <h2 className="mt-1 text-xl font-extrabold tracking-tight text-navy-900">
            {order.orderNumber}
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Placed {formatDateTime(order.createdAt)} · {order.channel} · {order.paymentMethod}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <OrderStatusBadge status={order.status} />
          {canRetryPayment && <RetryPaymentButton orderId={order.id} />}
          {canCancel && <CancelOrderButton orderId={order.id} />}
        </div>
      </div>

      {/* Progress tracker */}
      {!isCancelled && (
        <div className="animate-fade-up overflow-x-auto rounded-2xl border border-slate-100 bg-white p-6 shadow-soft">
          <ol className="flex min-w-[560px] items-center">
            {ORDER_FLOW.slice(1).map((step, i) => {
              const stepIndex = i + 1;
              const done = currentStepIndex >= stepIndex;
              const isLast = stepIndex === ORDER_FLOW.length - 1;
              return (
                <li key={step} className={cn("flex items-center", !isLast && "flex-1")}>
                  <div className="flex flex-col items-center">
                    <span
                      className={cn(
                        "flex size-9 items-center justify-center rounded-full border-2 text-xs font-bold transition-all duration-500",
                        done
                          ? "border-transparent bg-gradient-to-br from-brand-600 to-accent-500 text-white shadow-soft"
                          : "border-slate-200 bg-white text-slate-300"
                      )}
                    >
                      {done ? <Check className="size-4" /> : stepIndex}
                    </span>
                    <span
                      className={cn(
                        "mt-2 whitespace-nowrap text-[10px] font-bold uppercase tracking-wide",
                        done ? "text-brand-700" : "text-slate-300"
                      )}
                    >
                      {step.replaceAll("_", " ")}
                    </span>
                  </div>
                  {!isLast && (
                    <span
                      className={cn(
                        "mx-2 mb-5 h-0.5 flex-1 rounded-full transition-all duration-700",
                        currentStepIndex > stepIndex
                          ? "bg-gradient-to-r from-brand-500 to-accent-400"
                          : "bg-slate-100"
                      )}
                    />
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          {/* Items */}
          <div className="animate-fade-up rounded-2xl border border-slate-100 bg-white shadow-soft">
            <h3 className="border-b border-slate-100 px-6 py-4 text-base font-extrabold text-navy-900">
              Items ({order.items.length})
            </h3>
            <div className="divide-y divide-slate-50">
              {order.items.map((item) => (
                <div key={item.id} className="flex items-center gap-4 px-6 py-4">
                  <span className="relative size-16 shrink-0 overflow-hidden rounded-xl bg-slate-50">
                    {item.imageUrl ? (
                      <Image src={item.imageUrl} alt={item.name} fill sizes="64px" className="object-contain p-1.5" />
                    ) : (
                      <ImageOff className="m-auto mt-5 size-5 text-slate-200" />
                    )}
                  </span>
                  <div className="flex-1">
                    <p className="text-sm font-bold text-navy-900">{item.name}</p>
                    <p className="mt-0.5 text-xs text-slate-400">
                      SKU {item.sku} · {formatINR(item.unitPrice)} × {item.quantity} · GST {item.gstRate}%
                    </p>
                  </div>
                  <p className="text-sm font-extrabold text-navy-900">{formatINR(item.lineTotal)}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Shipments */}
          {order.shipments.length > 0 && (
            <div className="animate-fade-up rounded-2xl border border-slate-100 bg-white p-6 shadow-soft">
              <h3 className="flex items-center gap-2 text-base font-extrabold text-navy-900">
                <Truck className="size-5 text-brand-600" /> Shipment
              </h3>
              {order.shipments.map((s) => (
                <div key={s.id} className="mt-3 rounded-xl border border-slate-100 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-navy-900">
                        {s.courierName ?? s.provider}
                        {s.awbCode && <span className="ml-2 text-xs font-semibold text-slate-400">AWB: {s.awbCode}</span>}
                      </p>
                    </div>
                    <ShipmentStatusBadge status={s.status} />
                  </div>
                  {s.trackingUrl && (
                    <a
                      href={s.trackingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="link-underline mt-2 inline-block text-xs font-bold text-brand-700"
                    >
                      Track package →
                    </a>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Timeline */}
          <div className="animate-fade-up rounded-2xl border border-slate-100 bg-white p-6 shadow-soft">
            <h3 className="text-base font-extrabold text-navy-900">Order history</h3>
            <ol className="mt-4 space-y-4 border-l-2 border-slate-100 pl-5">
              {order.statusHistory.map((h) => (
                <li key={h.id} className="relative">
                  <span className="absolute -left-[27px] top-1 size-3 rounded-full bg-gradient-to-br from-brand-500 to-accent-400 ring-4 ring-white" />
                  <p className="text-sm font-bold text-navy-900">{h.status.replaceAll("_", " ")}</p>
                  {h.note && <p className="text-xs text-slate-500">{h.note}</p>}
                  <p className="text-[11px] text-slate-400">{formatDateTime(h.createdAt)}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          <div className="animate-fade-up rounded-2xl border border-slate-100 bg-white p-6 shadow-soft">
            <h3 className="text-base font-extrabold text-navy-900">Payment</h3>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-500">Subtotal (ex. GST)</dt>
                <dd className="font-semibold">{formatINR(order.subtotal - order.taxAmount)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">GST</dt>
                <dd className="font-semibold">{formatINR(order.taxAmount)}</dd>
              </div>
              {order.discount > 0 && (
                <div className="flex justify-between text-emerald-600">
                  <dt>Discount{order.couponCode ? ` (${order.couponCode})` : ""}</dt>
                  <dd className="font-bold">−{formatINR(order.discount)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-slate-500">Shipping</dt>
                <dd className="font-semibold">
                  {order.shippingCharge === 0 ? "FREE" : formatINR(order.shippingCharge)}
                </dd>
              </div>
              <div className="flex justify-between border-t border-dashed border-slate-200 pt-2.5 text-base">
                <dt className="font-extrabold text-navy-900">Total</dt>
                <dd className="font-extrabold text-navy-900">{formatINR(order.total)}</dd>
              </div>
            </dl>
            {order.payments[0] && (
              <div className="mt-4 flex items-center justify-between rounded-xl bg-slate-50 px-4 py-2.5">
                <span className="text-xs font-semibold text-slate-500">
                  {order.payments[0].provider.toUpperCase()}
                  {order.payments[0].method ? ` · ${order.payments[0].method}` : ""}
                </span>
                <PaymentStatusBadge status={order.payments[0].status} />
              </div>
            )}
            {order.invoice && (
              <a
                href={`/account/orders/${order.id}/invoice`}
                target="_blank"
                className="mt-4 flex items-center justify-center gap-2 rounded-xl border border-brand-200 bg-brand-50 px-4 py-2.5 text-sm font-bold text-brand-800 transition-all hover:bg-brand-100"
              >
                <FileText className="size-4" /> Download GST Invoice
              </a>
            )}
          </div>

          <div className="animate-fade-up rounded-2xl border border-slate-100 bg-white p-6 shadow-soft">
            <h3 className="flex items-center gap-2 text-base font-extrabold text-navy-900">
              <MapPin className="size-4 text-brand-600" /> Delivery address
            </h3>
            <p className="mt-3 text-sm font-bold text-navy-900">{addr.fullName}</p>
            <p className="mt-1 text-sm leading-relaxed text-slate-500">
              {addr.line1}
              {addr.line2 ? `, ${addr.line2}` : ""}
              {addr.landmark ? `, ${addr.landmark}` : ""}
              <br />
              {addr.city}, {addr.state} — {addr.pincode}
            </p>
            <p className="mt-1.5 text-xs text-slate-400">📞 {addr.phone}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
