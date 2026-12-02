import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  Building2,
  ClipboardList,
  Clock,
  FileText,
  IndianRupee,
  Package,
  Plus,
  ShieldAlert,
  Tags,
} from "lucide-react";
import { getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { formatINR, formatDate } from "@/lib/utils";
import { B2BStatusBadge, OrderStatusBadge } from "@/components/order-status-badge";
import { QuoteList } from "./quote-list";

export const metadata: Metadata = { title: "Business Dashboard" };
export const dynamic = "force-dynamic";

export default async function B2BDashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/b2b/dashboard");
  if (user.role !== "B2B_CUSTOMER") redirect("/b2b");

  const profile = await db.businessProfile.findUnique({ where: { userId: user.id } });
  if (!profile) redirect("/b2b");

  const approved = profile.status === "APPROVED";

  const [orderAgg, pendingOrders, recentOrders, quotes, priceList, addresses] = await Promise.all([
    db.order.aggregate({
      where: { userId: user.id, status: { notIn: ["CANCELLED", "PENDING_PAYMENT"] } },
      _count: true,
      _sum: { total: true },
    }),
    db.order.count({ where: { userId: user.id, status: "PENDING_PAYMENT" } }),
    db.order.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: { id: true, orderNumber: true, status: true, total: true, createdAt: true },
    }),
    db.quotation.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 10,
      include: { items: { include: { product: { select: { name: true, sku: true } } } } },
    }),
    db.b2BPriceList.findMany({
      where: { userId: user.id },
      include: { product: { select: { name: true, slug: true, sku: true, sellingPrice: true } } },
      orderBy: { updatedAt: "desc" },
    }),
    db.address.findMany({
      where: { userId: user.id },
      orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
      select: { id: true, label: true, city: true, pincode: true },
    }),
  ]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      {/* Heading */}
      <div className="animate-fade-up flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-700 to-accent-500 text-white shadow-soft">
            <Building2 className="size-6" />
          </span>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-navy-900">
              {profile.businessName}
            </h1>
            <p className="mt-0.5 flex flex-wrap items-center gap-2 text-sm text-slate-500">
              {profile.gstin && <span>GSTIN: {profile.gstin}</span>}
              <B2BStatusBadge status={profile.status} />
            </p>
          </div>
        </div>
        {approved && (
          <Link
            href="/b2b/dashboard/rfq"
            className="btn-gradient shine group inline-flex h-11 items-center gap-2 rounded-xl px-5 text-sm font-bold text-white shadow-soft"
          >
            <Plus className="size-4" /> New RFQ
          </Link>
        )}
      </div>

      {/* Status notices */}
      {profile.status === "PENDING" && (
        <div className="mt-6 flex animate-fade-up items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-5">
          <Clock className="mt-0.5 size-5 shrink-0 text-amber-600" />
          <div>
            <p className="text-sm font-bold text-amber-800">Verification in progress</p>
            <p className="mt-1 text-sm leading-relaxed text-amber-700">
              Our team is verifying your GSTIN and business details — usually done within 1 business
              day. You can browse the catalogue meanwhile; wholesale prices unlock on approval.
            </p>
          </div>
        </div>
      )}
      {profile.status === "REJECTED" && (
        <div className="mt-6 flex animate-fade-up items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-5">
          <ShieldAlert className="mt-0.5 size-5 shrink-0 text-red-600" />
          <div>
            <p className="text-sm font-bold text-red-800">Application rejected</p>
            <p className="mt-1 text-sm text-red-700">
              {profile.rejectionReason ?? "Your application could not be verified."} Contact{" "}
              <Link href="/contact" className="font-bold underline">support</Link> to resolve this.
            </p>
          </div>
        </div>
      )}
      {profile.status === "SUSPENDED" && (
        <div className="mt-6 flex animate-fade-up items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-5">
          <ShieldAlert className="mt-0.5 size-5 shrink-0 text-red-600" />
          <p className="text-sm font-bold text-red-800">
            This business account is suspended. Contact support for assistance.
          </p>
        </div>
      )}

      {/* Stats */}
      <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { icon: Package, label: "Orders placed", value: String(orderAgg._count) },
          { icon: IndianRupee, label: "Total business", value: formatINR(orderAgg._sum.total ?? 0) },
          { icon: ClipboardList, label: "RFQs sent", value: String(quotes.length) },
          { icon: Clock, label: "Awaiting payment", value: String(pendingOrders) },
        ].map((s, i) => (
          <div
            key={s.label}
            className="card-lift animate-fade-up rounded-2xl border border-slate-100 bg-white p-5 shadow-soft"
            style={{ animationDelay: `${i * 80}ms` }}
          >
            <span className="flex size-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand-50 to-teal-50">
              <s.icon className="size-5 text-brand-700" />
            </span>
            <p className="mt-3 text-2xl font-extrabold tracking-tight text-navy-900">{s.value}</p>
            <p className="mt-0.5 text-xs font-semibold uppercase tracking-wider text-slate-400">{s.label}</p>
          </div>
        ))}
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        {/* Quotations */}
        <section className="animate-fade-up">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold text-navy-900">Quotations (RFQ)</h2>
            {approved && (
              <Link href="/b2b/dashboard/rfq" className="link-underline text-xs font-bold text-brand-700">
                Request a quote →
              </Link>
            )}
          </div>
          <div className="mt-4">
            <QuoteList
              quotes={quotes.map((q) => ({
                id: q.id,
                quoteNumber: q.quoteNumber,
                status: q.status,
                createdAt: q.createdAt.toISOString(),
                quotedTotal: q.quotedTotal,
                validUntil: q.validUntil?.toISOString() ?? null,
                adminNote: q.adminNote,
                items: q.items.map((i) => ({
                  name: i.product.name,
                  sku: i.product.sku,
                  quantity: i.quantity,
                  quotedPrice: i.quotedPrice,
                })),
              }))}
              addresses={addresses}
            />
          </div>
        </section>

        {/* Recent orders + price list */}
        <div className="space-y-8">
          <section className="animate-fade-up rounded-2xl border border-slate-100 bg-white shadow-soft">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h2 className="text-base font-extrabold text-navy-900">Recent orders</h2>
              <Link href="/account/orders" className="link-underline text-xs font-bold text-brand-700">
                View all →
              </Link>
            </div>
            {recentOrders.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-slate-400">No orders yet.</p>
            ) : (
              <div className="divide-y divide-slate-50">
                {recentOrders.map((o) => (
                  <Link
                    key={o.id}
                    href={`/account/orders/${o.id}`}
                    className="group flex items-center justify-between px-5 py-3.5 transition-colors hover:bg-brand-50/40"
                  >
                    <div>
                      <p className="text-sm font-bold text-navy-900">{o.orderNumber}</p>
                      <p className="text-xs text-slate-400">{formatDate(o.createdAt)}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <OrderStatusBadge status={o.status} />
                      <span className="text-sm font-extrabold text-navy-900">{formatINR(o.total)}</span>
                      <ArrowRight className="size-4 text-slate-300 transition-transform group-hover:translate-x-1" />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>

          <section className="animate-fade-up rounded-2xl border border-slate-100 bg-white shadow-soft">
            <div className="flex items-center gap-2 border-b border-slate-100 px-5 py-4">
              <Tags className="size-4 text-brand-600" />
              <h2 className="text-base font-extrabold text-navy-900">Your negotiated price list</h2>
            </div>
            {priceList.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-slate-400">
                No negotiated prices yet — accepted RFQs and sales-desk agreements appear here.
              </p>
            ) : (
              <div className="divide-y divide-slate-50">
                {priceList.map((p) => (
                  <Link
                    key={p.id}
                    href={`/products/${p.product.slug}`}
                    className="flex items-center justify-between px-5 py-3 transition-colors hover:bg-brand-50/40"
                  >
                    <div>
                      <p className="text-sm font-semibold text-navy-900">{p.product.name}</p>
                      <p className="text-xs text-slate-400">
                        SKU {p.product.sku} · min {p.minQty} units
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-extrabold text-brand-700">{formatINR(p.price)}</p>
                      <p className="text-[11px] text-slate-400 line-through">
                        {formatINR(p.product.sellingPrice)}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>

          <section className="animate-fade-up rounded-2xl bg-hero-mesh p-6">
            <p className="flex items-center gap-2 text-sm font-bold text-white">
              <FileText className="size-4 text-accent-400" /> GST invoices
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
              Every order ships with a GST invoice carrying your GSTIN
              {profile.gstin ? ` (${profile.gstin})` : ""} — download them anytime from order details.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
