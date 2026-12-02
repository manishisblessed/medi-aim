import type { Metadata } from "next";
import Link from "next/link";
import { Download, IndianRupee, Package, ReceiptText, ShoppingCart, Users } from "lucide-react";
import { requireStaff } from "@/lib/auth/rbac";
import { db } from "@/lib/db";
import { formatINR } from "@/lib/utils";
import { PageHeader } from "@/components/admin/page-header";

export const metadata: Metadata = { title: "Reports — Admin" };
export const dynamic = "force-dynamic";

const REVENUE_STATUSES = ["CONFIRMED", "PROCESSING", "PACKED", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED"] as const;

function parseRange(sp: Record<string, string | undefined>) {
  const now = new Date();
  const to = sp.to ? new Date(`${sp.to}T23:59:59.999`) : now;
  const from = sp.from
    ? new Date(`${sp.from}T00:00:00`)
    : new Date(now.getTime() - 29 * 24 * 60 * 60 * 1000);
  from.setHours(0, 0, 0, 0);
  return { from, to };
}

export default async function AdminReportsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  await requireStaff("reports");
  const sp = await searchParams;
  const { from, to } = parseRange(sp);

  const orderWhere = {
    createdAt: { gte: from, lte: to },
    status: { in: [...REVENUE_STATUSES] },
  };

  const [sales, byChannel, invoiceAgg, topProducts, topCustomers, refunds] = await Promise.all([
    db.order.aggregate({ where: orderWhere, _sum: { total: true, taxAmount: true, discount: true, shippingCharge: true }, _count: true }),
    db.order.groupBy({ by: ["channel"], where: orderWhere, _sum: { total: true }, _count: true }),
    db.invoice.aggregate({
      where: { issuedAt: { gte: from, lte: to } },
      _sum: { subtotal: true, cgst: true, sgst: true, igst: true, total: true },
      _count: true,
    }),
    db.orderItem.groupBy({
      by: ["productId", "name", "sku"],
      where: { order: orderWhere },
      _sum: { quantity: true, lineTotal: true },
      orderBy: { _sum: { lineTotal: "desc" } },
      take: 10,
    }),
    db.order.groupBy({
      by: ["userId"],
      where: orderWhere,
      _sum: { total: true },
      _count: true,
      orderBy: { _sum: { total: "desc" } },
      take: 10,
    }),
    db.refund.aggregate({
      where: { createdAt: { gte: from, lte: to }, status: "PROCESSED" },
      _sum: { amount: true },
      _count: true,
    }),
  ]);

  const customerUsers = await db.user.findMany({
    where: { id: { in: topCustomers.map((c) => c.userId) } },
    select: { id: true, name: true, email: true, role: true, businessProfile: { select: { businessName: true } } },
  });
  const userOf = (id: string) => customerUsers.find((u) => u.id === id);

  const revenue = sales._sum.total ?? 0;
  const aov = sales._count > 0 ? Math.round(revenue / sales._count) : 0;

  const fmt = (d: Date) => d.toISOString().slice(0, 10);
  const exportQs = `from=${fmt(from)}&to=${fmt(to)}`;

  const summary = [
    { label: "Revenue", value: formatINR(revenue), icon: IndianRupee, tone: "from-brand-600 to-accent-500" },
    { label: "Orders", value: String(sales._count), icon: ShoppingCart, tone: "from-emerald-500 to-teal-500" },
    { label: "Avg. order value", value: formatINR(aov), icon: Package, tone: "from-violet-500 to-purple-500" },
    { label: "GST collected", value: formatINR(sales._sum.taxAmount ?? 0), icon: ReceiptText, tone: "from-amber-500 to-orange-500" },
    { label: "Refunded", value: formatINR(refunds._sum.amount ?? 0), icon: Users, tone: "from-rose-500 to-red-500" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports"
        description={`${fmt(from)} → ${fmt(to)} · paid orders only`}
        actions={
          <form className="flex flex-wrap items-center gap-2" action="/admin/reports" method="get">
            <input
              type="date"
              name="from"
              defaultValue={fmt(from)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-navy-900 outline-none focus:border-brand-400"
            />
            <span className="text-xs text-slate-400">to</span>
            <input
              type="date"
              name="to"
              defaultValue={fmt(to)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-navy-900 outline-none focus:border-brand-400"
            />
            <button
              type="submit"
              className="rounded-xl bg-navy-900 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-navy-800"
            >
              Apply
            </button>
          </form>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {summary.map((s, i) => (
          <div
            key={s.label}
            className="animate-fade-up rounded-2xl border border-slate-100 bg-white p-4 shadow-soft"
            style={{ animationDelay: `${i * 60}ms` }}
          >
            <span className={`flex size-9 items-center justify-center rounded-xl bg-gradient-to-br ${s.tone} text-white`}>
              <s.icon className="size-4" />
            </span>
            <p className="mt-3 text-lg font-extrabold text-navy-900">{s.value}</p>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{s.label}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        {/* GST summary */}
        <section className="animate-fade-up rounded-2xl border border-slate-100 bg-white p-5 shadow-soft">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-navy-900">GST summary (from issued invoices)</h2>
            <a
              href={`/admin/reports/export?type=gst&${exportQs}`}
              className="flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-[11px] font-bold text-slate-600 hover:border-brand-300 hover:text-brand-700"
            >
              <Download className="size-3" /> CSV
            </a>
          </div>
          <dl className="mt-4 space-y-2.5 text-sm">
            {[
              ["Invoices issued", String(invoiceAgg._count)],
              ["Taxable value", formatINR(invoiceAgg._sum.subtotal ?? 0)],
              ["CGST", formatINR(invoiceAgg._sum.cgst ?? 0)],
              ["SGST", formatINR(invoiceAgg._sum.sgst ?? 0)],
              ["IGST", formatINR(invoiceAgg._sum.igst ?? 0)],
            ].map(([k, v]) => (
              <div key={k} className="flex items-center justify-between border-b border-dashed border-slate-100 pb-2">
                <dt className="text-slate-500">{k}</dt>
                <dd className="font-bold text-navy-900">{v}</dd>
              </div>
            ))}
            <div className="flex items-center justify-between pt-1">
              <dt className="font-bold text-navy-900">Invoice total</dt>
              <dd className="text-base font-extrabold text-brand-700">{formatINR(invoiceAgg._sum.total ?? 0)}</dd>
            </div>
          </dl>
        </section>

        {/* Channel split */}
        <section className="animate-fade-up rounded-2xl border border-slate-100 bg-white p-5 shadow-soft">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-navy-900">Sales by channel</h2>
            <a
              href={`/admin/reports/export?type=sales&${exportQs}`}
              className="flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-[11px] font-bold text-slate-600 hover:border-brand-300 hover:text-brand-700"
            >
              <Download className="size-3" /> Orders CSV
            </a>
          </div>
          <div className="mt-4 space-y-4">
            {(["B2C", "B2B"] as const).map((ch) => {
              const row = byChannel.find((c) => c.channel === ch);
              const amt = row?._sum.total ?? 0;
              const pct = revenue > 0 ? Math.round((amt / revenue) * 100) : 0;
              return (
                <div key={ch}>
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-bold text-navy-900">{ch === "B2C" ? "Retail (B2C)" : "Wholesale (B2B)"}</span>
                    <span className="font-extrabold text-navy-900">
                      {formatINR(amt)} <span className="text-xs font-semibold text-slate-400">· {row?._count ?? 0} orders</span>
                    </span>
                  </div>
                  <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full bg-gradient-to-r ${ch === "B2C" ? "from-brand-500 to-accent-400" : "from-navy-800 to-brand-700"} transition-all duration-700`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
            <div className="grid grid-cols-3 gap-3 border-t border-dashed border-slate-100 pt-3 text-center text-xs">
              <div>
                <p className="font-extrabold text-navy-900">{formatINR(sales._sum.discount ?? 0)}</p>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Discounts given</p>
              </div>
              <div>
                <p className="font-extrabold text-navy-900">{formatINR(sales._sum.shippingCharge ?? 0)}</p>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Shipping collected</p>
              </div>
              <div>
                <p className="font-extrabold text-navy-900">{refunds._count}</p>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Refunds</p>
              </div>
            </div>
          </div>
        </section>

        {/* Top products */}
        <section className="animate-fade-up rounded-2xl border border-slate-100 bg-white shadow-soft">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h2 className="text-sm font-extrabold text-navy-900">Top products</h2>
            <a
              href={`/admin/reports/export?type=products&${exportQs}`}
              className="flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-[11px] font-bold text-slate-600 hover:border-brand-300 hover:text-brand-700"
            >
              <Download className="size-3" /> CSV
            </a>
          </div>
          {topProducts.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-slate-400">No sales in this period.</p>
          ) : (
            <div className="divide-y divide-slate-50">
              {topProducts.map((p, i) => (
                <div key={p.productId} className="flex items-center justify-between px-5 py-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-xs font-extrabold text-brand-700">
                      {i + 1}
                    </span>
                    <div className="min-w-0">
                      <Link href={`/admin/products/${p.productId}`} className="block truncate text-sm font-bold text-navy-900 hover:text-brand-700">
                        {p.name}
                      </Link>
                      <p className="text-[10px] text-slate-400">SKU {p.sku} · {p._sum.quantity ?? 0} units</p>
                    </div>
                  </div>
                  <span className="shrink-0 text-sm font-extrabold text-navy-900">{formatINR(p._sum.lineTotal ?? 0)}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Top customers */}
        <section className="animate-fade-up rounded-2xl border border-slate-100 bg-white shadow-soft">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h2 className="text-sm font-extrabold text-navy-900">Top customers</h2>
            <a
              href={`/admin/reports/export?type=customers&${exportQs}`}
              className="flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-[11px] font-bold text-slate-600 hover:border-brand-300 hover:text-brand-700"
            >
              <Download className="size-3" /> CSV
            </a>
          </div>
          {topCustomers.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-slate-400">No customer activity in this period.</p>
          ) : (
            <div className="divide-y divide-slate-50">
              {topCustomers.map((c, i) => {
                const u = userOf(c.userId);
                return (
                  <div key={c.userId} className="flex items-center justify-between px-5 py-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-xs font-extrabold text-teal-700">
                        {i + 1}
                      </span>
                      <div className="min-w-0">
                        <Link href={`/admin/customers/${c.userId}`} className="block truncate text-sm font-bold text-navy-900 hover:text-brand-700">
                          {u?.businessProfile?.businessName || u?.name || "Customer"}
                        </Link>
                        <p className="text-[10px] text-slate-400">
                          {u?.role === "B2B_CUSTOMER" ? "B2B" : "B2C"} · {c._count} orders
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 text-sm font-extrabold text-navy-900">{formatINR(c._sum.total ?? 0)}</span>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
