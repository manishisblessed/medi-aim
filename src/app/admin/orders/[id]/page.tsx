import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ArrowLeft, FileText, ImageOff, MapPin, StickyNote, User } from "lucide-react";
import { requireStaff } from "@/lib/auth/rbac";
import { db } from "@/lib/db";
import { allowedTransitions } from "@/lib/orders";
import { formatINR, formatDateTime } from "@/lib/utils";
import { PageHeader } from "@/components/admin/page-header";
import {
  OrderStatusBadge,
  PaymentStatusBadge,
  ShipmentStatusBadge,
} from "@/components/order-status-badge";
import { Badge } from "@/components/ui/badge";
import {
  StatusChanger,
  ShipmentCreator,
  RefundCreator,
  AdminNoteEditor,
} from "./order-admin-actions";

export const metadata: Metadata = { title: "Order — Admin" };
export const dynamic = "force-dynamic";

interface AddressSnapshot {
  fullName?: string; phone?: string; line1?: string; line2?: string | null;
  landmark?: string | null; city?: string; state?: string; pincode?: string;
}

export default async function AdminOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireStaff("orders");
  const { id } = await params;

  const order = await db.order.findUnique({
    where: { id },
    include: {
      user: { include: { businessProfile: { select: { businessName: true, gstin: true } } } },
      items: true,
      payments: { orderBy: { createdAt: "desc" } },
      refunds: { orderBy: { createdAt: "desc" } },
      shipments: { orderBy: { createdAt: "desc" } },
      invoice: { select: { invoiceNumber: true } },
      statusHistory: { orderBy: { createdAt: "desc" } },
      quotation: { select: { quoteNumber: true } },
    },
  });
  if (!order) notFound();

  const addr = order.shippingAddress as AddressSnapshot;
  const refunded = order.refunds.reduce((n, r) => (r.status !== "FAILED" ? n + r.amount : n), 0);
  const refundable = Math.max(order.total - refunded, 0);
  const hasCapturedPayment = order.payments.some((p) => ["CAPTURED", "PARTIALLY_REFUNDED"].includes(p.status));

  return (
    <div className="space-y-6">
      <PageHeader
        title={order.orderNumber}
        description={`Placed ${formatDateTime(order.createdAt)} · ${order.channel} · ${order.paymentMethod}${order.quotation ? ` · from ${order.quotation.quoteNumber}` : ""}`}
        actions={
          <>
            <Link
              href="/admin/orders"
              className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-navy-800 shadow-xs hover:border-brand-300 hover:text-brand-700"
            >
              <ArrowLeft className="size-3.5" /> All orders
            </Link>
            {order.invoice && (
              <a
                href={`/account/orders/${order.id}/invoice`}
                target="_blank"
                className="flex items-center gap-1.5 rounded-xl border border-brand-200 bg-brand-50 px-4 py-2 text-xs font-bold text-brand-800 transition-all hover:shadow-soft"
              >
                <FileText className="size-3.5" /> Invoice {order.invoice.invoiceNumber}
              </a>
            )}
            <OrderStatusBadge status={order.status} />
          </>
        }
      />

      <div className="grid gap-6 xl:grid-cols-3">
        {/* Left: items + payments + history */}
        <div className="space-y-6 xl:col-span-2">
          <section className="animate-fade-up rounded-2xl border border-slate-100 bg-white shadow-soft">
            <h2 className="border-b border-slate-100 px-5 py-4 text-sm font-extrabold text-navy-900">
              Items ({order.items.length})
            </h2>
            <div className="divide-y divide-slate-50">
              {order.items.map((i) => (
                <div key={i.id} className="flex items-center gap-4 px-5 py-3.5">
                  <span className="relative size-12 shrink-0 overflow-hidden rounded-lg bg-slate-50">
                    {i.imageUrl ? (
                      <Image src={i.imageUrl} alt="" fill sizes="48px" className="object-contain p-1" />
                    ) : (
                      <ImageOff className="m-auto mt-3.5 size-4 text-slate-200" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-navy-900">{i.name}</p>
                    <p className="text-[11px] text-slate-400">
                      SKU {i.sku} · {formatINR(i.unitPrice)} × {i.quantity} · GST {i.gstRate}% ({formatINR(i.gstAmount)})
                    </p>
                  </div>
                  <p className="text-sm font-extrabold text-navy-900">{formatINR(i.lineTotal)}</p>
                </div>
              ))}
            </div>
            <dl className="space-y-1.5 border-t border-dashed border-slate-200 px-5 py-4 text-sm">
              <div className="flex justify-between"><dt className="text-slate-500">Subtotal (ex. GST)</dt><dd className="font-semibold">{formatINR(order.subtotal - order.taxAmount)}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">GST</dt><dd className="font-semibold">{formatINR(order.taxAmount)}</dd></div>
              {order.discount > 0 && (
                <div className="flex justify-between text-emerald-600"><dt>Discount {order.couponCode && `(${order.couponCode})`}</dt><dd className="font-bold">−{formatINR(order.discount)}</dd></div>
              )}
              <div className="flex justify-between"><dt className="text-slate-500">Shipping</dt><dd className="font-semibold">{order.shippingCharge === 0 ? "FREE" : formatINR(order.shippingCharge)}</dd></div>
              <div className="flex justify-between pt-2 text-base"><dt className="font-extrabold text-navy-900">Total</dt><dd className="font-extrabold text-navy-900">{formatINR(order.total)}</dd></div>
              {refunded > 0 && (
                <div className="flex justify-between text-red-500"><dt className="font-bold">Refunded</dt><dd className="font-bold">−{formatINR(refunded)}</dd></div>
              )}
            </dl>
          </section>

          {/* Payments */}
          <section className="animate-fade-up rounded-2xl border border-slate-100 bg-white shadow-soft">
            <h2 className="border-b border-slate-100 px-5 py-4 text-sm font-extrabold text-navy-900">Payments</h2>
            <div className="divide-y divide-slate-50">
              {order.payments.map((p) => (
                <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                  <div>
                    <p className="text-sm font-bold text-navy-900">
                      {p.provider.toUpperCase()} {p.method && <span className="text-xs text-slate-400">· {p.method}</span>}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {p.providerOrderId && `Order: ${p.providerOrderId}`}
                      {p.providerPaymentId && ` · Payment: ${p.providerPaymentId}`}
                    </p>
                    {p.failureReason && <p className="text-[11px] text-red-500">{p.failureReason}</p>}
                  </div>
                  <div className="flex items-center gap-3">
                    <PaymentStatusBadge status={p.status} />
                    <span className="text-sm font-extrabold text-navy-900">{formatINR(p.amount)}</span>
                  </div>
                </div>
              ))}
              {order.payments.length === 0 && (
                <p className="px-5 py-6 text-center text-xs text-slate-400">No payment records.</p>
              )}
            </div>
            {order.refunds.length > 0 && (
              <>
                <h3 className="border-y border-slate-100 bg-slate-50/50 px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  Refunds
                </h3>
                <div className="divide-y divide-slate-50">
                  {order.refunds.map((r) => (
                    <div key={r.id} className="flex items-center justify-between px-5 py-3 text-sm">
                      <div>
                        <p className="font-semibold text-navy-900">{r.reason ?? "Refund"}</p>
                        <p className="text-[11px] text-slate-400">
                          {formatDateTime(r.createdAt)}
                          {r.providerRefundId && ` · ${r.providerRefundId}`}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <Badge variant={r.status === "PROCESSED" ? "success" : r.status === "FAILED" ? "destructive" : "warning"}>
                          {r.status}
                        </Badge>
                        <span className="font-extrabold text-red-500">−{formatINR(r.amount)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </section>

          {/* Shipments */}
          <section className="animate-fade-up rounded-2xl border border-slate-100 bg-white shadow-soft">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
              <h2 className="text-sm font-extrabold text-navy-900">Shipments</h2>
              <ShipmentCreator
                orderId={order.id}
                canShip={["CONFIRMED", "PROCESSING", "PACKED"].includes(order.status)}
              />
            </div>
            <div className="divide-y divide-slate-50">
              {order.shipments.map((s) => (
                <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                  <div>
                    <p className="text-sm font-bold text-navy-900">
                      {s.courierName ?? s.provider}
                      {s.awbCode && <span className="ml-2 text-xs font-semibold text-slate-400">AWB {s.awbCode}</span>}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {s.provider}
                      {s.providerOrderId && ` · ${s.providerOrderId}`} · {formatDateTime(s.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {s.labelUrl && (
                      <a href={s.labelUrl} target="_blank" rel="noopener noreferrer" className="text-xs font-bold text-brand-700 hover:underline">
                        Label
                      </a>
                    )}
                    <ShipmentStatusBadge status={s.status} />
                  </div>
                </div>
              ))}
              {order.shipments.length === 0 && (
                <p className="px-5 py-6 text-center text-xs text-slate-400">No shipments yet.</p>
              )}
            </div>
          </section>

          {/* History */}
          <section className="animate-fade-up rounded-2xl border border-slate-100 bg-white p-5 shadow-soft">
            <h2 className="text-sm font-extrabold text-navy-900">Status history</h2>
            <ol className="mt-4 space-y-3.5 border-l-2 border-slate-100 pl-5">
              {order.statusHistory.map((h) => (
                <li key={h.id} className="relative">
                  <span className="absolute -left-[26px] top-1 size-2.5 rounded-full bg-gradient-to-br from-brand-500 to-accent-400 ring-4 ring-white" />
                  <p className="text-sm font-bold text-navy-900">{h.status.replaceAll("_", " ")}</p>
                  {h.note && <p className="text-xs text-slate-500">{h.note}</p>}
                  <p className="text-[11px] text-slate-400">{formatDateTime(h.createdAt)}</p>
                </li>
              ))}
            </ol>
          </section>
        </div>

        {/* Right: actions + customer */}
        <div className="space-y-6">
          <section className="animate-fade-up rounded-2xl border border-slate-100 bg-white p-5 shadow-soft">
            <h2 className="text-sm font-extrabold text-navy-900">Actions</h2>
            <div className="mt-4 space-y-4">
              <StatusChanger
                orderId={order.id}
                current={order.status}
                allowed={allowedTransitions(order.status)}
              />
              <RefundCreator
                orderId={order.id}
                maxRupees={Math.floor(refundable / 100)}
                disabled={refundable <= 0 || (!hasCapturedPayment && order.paymentMethod !== "COD")}
              />
            </div>
          </section>

          <section className="animate-fade-up rounded-2xl border border-slate-100 bg-white p-5 shadow-soft">
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-navy-900">
              <User className="size-4 text-brand-600" /> Customer
            </h2>
            <Link href={`/admin/customers/${order.user.id}`} className="mt-3 block font-bold text-brand-700 hover:underline">
              {order.user.name}
            </Link>
            <p className="text-xs text-slate-400">{order.user.email}</p>
            {order.user.phone && <p className="text-xs text-slate-400">{order.user.phone}</p>}
            {order.user.businessProfile && (
              <p className="mt-2 rounded-xl bg-brand-50 px-3 py-2 text-xs text-brand-900">
                <b>{order.user.businessProfile.businessName}</b>
                {order.user.businessProfile.gstin && <><br />GSTIN: {order.user.businessProfile.gstin}</>}
              </p>
            )}
          </section>

          <section className="animate-fade-up rounded-2xl border border-slate-100 bg-white p-5 shadow-soft">
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-navy-900">
              <MapPin className="size-4 text-brand-600" /> Ship to
            </h2>
            <p className="mt-3 text-sm font-bold text-navy-900">{addr.fullName}</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              {addr.line1}{addr.line2 ? `, ${addr.line2}` : ""}{addr.landmark ? `, ${addr.landmark}` : ""}
              <br />
              {addr.city}, {addr.state} — {addr.pincode}
            </p>
            <p className="mt-1.5 text-xs text-slate-400">📞 {addr.phone}</p>
            {order.customerNote && (
              <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
                <b>Customer note:</b> {order.customerNote}
              </p>
            )}
          </section>

          <section className="animate-fade-up rounded-2xl border border-slate-100 bg-white p-5 shadow-soft">
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-navy-900">
              <StickyNote className="size-4 text-brand-600" /> Internal note
            </h2>
            <div className="mt-3">
              <AdminNoteEditor orderId={order.id} initial={order.adminNote ?? ""} />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
