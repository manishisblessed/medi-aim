import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, Package, FileText, ArrowRight } from "lucide-react";
import { requireUser } from "@/lib/auth/rbac";
import { db } from "@/lib/db";
import { formatINR } from "@/lib/utils";

export const metadata: Metadata = { title: "Order placed" };
export const dynamic = "force-dynamic";

export default async function CheckoutSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ order?: string }>;
}) {
  const user = await requireUser("/account/orders");
  const { order: orderId } = await searchParams;
  if (!orderId) notFound();

  const order = await db.order.findFirst({
    where: { id: orderId, userId: user.id },
    include: { items: true, invoice: { select: { invoiceNumber: true } } },
  });
  if (!order) notFound();

  return (
    <div className="mx-auto max-w-2xl px-4 py-16 text-center">
      <div className="relative mx-auto flex size-24 items-center justify-center">
        <span className="absolute inset-0 animate-ping rounded-full bg-emerald-200 opacity-40" />
        <span className="relative flex size-20 animate-scale-in items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-teal-500 shadow-glow">
          <CheckCircle2 className="size-10 text-white" />
        </span>
      </div>

      <h1 className="mt-7 animate-fade-up text-3xl font-extrabold tracking-tight text-navy-900">
        Order placed successfully! 🎉
      </h1>
      <p className="mt-3 animate-fade-up text-sm leading-relaxed text-slate-500">
        Thank you for your order. A confirmation email is on its way.
        {order.paymentMethod === "COD" && " Keep the payment ready at delivery."}
      </p>

      <div className="mt-8 animate-fade-up rounded-3xl border border-slate-100 bg-white p-6 text-left shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Order number</p>
            <p className="mt-0.5 text-lg font-extrabold text-gradient">{order.orderNumber}</p>
          </div>
          <div className="text-right">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Total paid</p>
            <p className="mt-0.5 text-lg font-extrabold text-navy-900">{formatINR(order.total)}</p>
          </div>
        </div>
        <div className="mt-4 space-y-1.5 border-t border-dashed border-slate-200 pt-4">
          {order.items.map((i) => (
            <p key={i.id} className="flex justify-between text-sm">
              <span className="text-slate-600">
                {i.name} <span className="text-slate-400">× {i.quantity}</span>
              </span>
              <span className="font-semibold text-navy-900">{formatINR(i.lineTotal)}</span>
            </p>
          ))}
        </div>
        {order.invoice && (
          <p className="mt-4 flex items-center gap-2 rounded-xl bg-brand-50 px-4 py-2.5 text-xs font-semibold text-brand-800">
            <FileText className="size-4" /> GST invoice {order.invoice.invoiceNumber} generated —
            download it from your order page.
          </p>
        )}
      </div>

      <div className="mt-8 flex animate-fade-up flex-col justify-center gap-3 sm:flex-row">
        <Link
          href={`/account/orders/${order.id}`}
          className="btn-gradient group inline-flex h-12 items-center justify-center gap-2 rounded-xl px-6 text-sm font-bold text-white shadow-soft"
        >
          <Package className="size-4" /> Track order
          <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
        </Link>
        <Link
          href="/shop"
          className="inline-flex h-12 items-center justify-center rounded-xl border border-slate-200 bg-white px-6 text-sm font-bold text-navy-800 transition-all hover:border-brand-300 hover:text-brand-700"
        >
          Continue shopping
        </Link>
      </div>
    </div>
  );
}
