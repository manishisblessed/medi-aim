import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  Clock,
  IndianRupee,
  Package,
  PackageCheck,
  PackageX,
  ShoppingBag,
  TrendingUp,
  Users,
} from "lucide-react";
import { requireStaff } from "@/lib/auth/rbac";
import { db } from "@/lib/db";
import { formatINR, formatDateTime } from "@/lib/utils";
import { StatCard } from "@/components/admin/stat-card";
import { PageHeader } from "@/components/admin/page-header";
import { RevenueChart, type RevenuePoint } from "@/components/admin/revenue-chart";
import { OrderStatusBadge } from "@/components/order-status-badge";

export const metadata: Metadata = { title: "Admin Dashboard" };
export const dynamic = "force-dynamic";

const PAID_STATUSES = ["CONFIRMED", "PROCESSING", "PACKED", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED"] as const;

export default async function AdminDashboard() {
  await requireStaff("dashboard");

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  const [
    totalSales,
    totalOrders,
    todaySales,
    monthSales,
    totalCustomers,
    b2bSales,
    b2cSales,
    pendingOrders,
    deliveredOrders,
    cancelledOrders,
    lowStock,
    pendingB2B,
    openQuotes,
    recentOrders,
    topProducts,
    last30,
  ] = await Promise.all([
    db.order.aggregate({ where: { status: { in: [...PAID_STATUSES] } }, _sum: { total: true } }),
    db.order.count(),
    db.order.aggregate({
      where: { status: { in: [...PAID_STATUSES] }, createdAt: { gte: todayStart } },
      _sum: { total: true },
      _count: true,
    }),
    db.order.aggregate({
      where: { status: { in: [...PAID_STATUSES] }, createdAt: { gte: monthStart } },
      _sum: { total: true },
    }),
    db.user.count({ where: { role: { in: ["B2C_CUSTOMER", "B2B_CUSTOMER"] } } }),
    db.order.aggregate({
      where: { channel: "B2B", status: { in: [...PAID_STATUSES] } },
      _sum: { total: true },
    }),
    db.order.aggregate({
      where: { channel: "B2C", status: { in: [...PAID_STATUSES] } },
      _sum: { total: true },
    }),
    db.order.count({ where: { status: { in: ["PENDING_PAYMENT", "CONFIRMED", "PROCESSING"] } } }),
    db.order.count({ where: { status: "DELIVERED" } }),
    db.order.count({ where: { status: "CANCELLED" } }),
    db.inventory.findMany({
      where: { quantity: { lte: db.inventory.fields.lowStockAt } },
      include: { product: { select: { name: true, sku: true, id: true } } },
      take: 6,
      orderBy: { quantity: "asc" },
    }),
    db.businessProfile.count({ where: { status: "PENDING" } }),
    db.quotation.count({ where: { status: { in: ["REQUESTED", "UNDER_REVIEW"] } } }),
    db.order.findMany({
      orderBy: { createdAt: "desc" },
      take: 8,
      include: { user: { select: { name: true } } },
    }),
    db.orderItem.groupBy({
      by: ["productId", "name"],
      _sum: { quantity: true, lineTotal: true },
      orderBy: { _sum: { lineTotal: "desc" } },
      take: 6,
      where: { order: { is: { status: { in: [...PAID_STATUSES] } } } },
    }),
    db.order.findMany({
      where: { createdAt: { gte: thirtyDaysAgo }, status: { in: [...PAID_STATUSES] } },
      select: { createdAt: true, total: true },
    }),
  ]);

  // Build 30-day revenue series
  const series: RevenuePoint[] = [];
  for (let i = 29; i >= 0; i--) {
    const day = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
    const key = day.toDateString();
    const dayOrders = last30.filter((o) => o.createdAt.toDateString() === key);
    series.push({
      date: day.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
      revenue: Math.round(dayOrders.reduce((n, o) => n + o.total, 0) / 100),
      orders: dayOrders.length,
    });
  }

  const b2b = b2bSales._sum.total ?? 0;
  const b2c = b2cSales._sum.total ?? 0;
  const split = b2b + b2c > 0 ? Math.round((b2b / (b2b + b2c)) * 100) : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description="Business performance at a glance."
        actions={
          <>
            {pendingB2B > 0 && (
              <Link
                href="/admin/b2b"
                className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-xs font-bold text-amber-800 transition-all hover:shadow-soft"
              >
                <Building2 className="size-3.5" /> {pendingB2B} B2B approval{pendingB2B > 1 ? "s" : ""} pending
              </Link>
            )}
            {openQuotes > 0 && (
              <Link
                href="/admin/quotes"
                className="flex items-center gap-2 rounded-xl border border-brand-200 bg-brand-50 px-4 py-2 text-xs font-bold text-brand-800 transition-all hover:shadow-soft"
              >
                {openQuotes} RFQ{openQuotes > 1 ? "s" : ""} awaiting quote
              </Link>
            )}
          </>
        }
      />

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard icon={IndianRupee} label="Total sales" value={formatINR(totalSales._sum.total ?? 0)} tone={0} />
        <StatCard icon={TrendingUp} label="This month" value={formatINR(monthSales._sum.total ?? 0)} tone={1} />
        <StatCard
          icon={ShoppingBag}
          label="Today"
          value={formatINR(todaySales._sum.total ?? 0)}
          hint={`${todaySales._count} order(s) today`}
          tone={2}
        />
        <StatCard icon={Users} label="Customers" value={String(totalCustomers)} tone={5} />
        <StatCard icon={Package} label="Total orders" value={String(totalOrders)} tone={2} />
        <StatCard icon={Clock} label="Open orders" value={String(pendingOrders)} tone={3} />
        <StatCard icon={PackageCheck} label="Delivered" value={String(deliveredOrders)} tone={1} />
        <StatCard icon={PackageX} label="Cancelled" value={String(cancelledOrders)} tone={4} />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        {/* Revenue chart */}
        <div className="animate-fade-up rounded-2xl border border-slate-100 bg-white p-6 shadow-soft xl:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-extrabold text-navy-900">Revenue — last 30 days</h2>
              <p className="text-xs text-slate-400">Confirmed and delivered orders</p>
            </div>
            <div className="flex items-center gap-4 text-xs font-bold">
              <span className="text-brand-700">B2B {split}%</span>
              <div className="h-2 w-28 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-brand-600 to-accent-400 transition-all duration-700"
                  style={{ width: `${split}%` }}
                />
              </div>
              <span className="text-slate-400">B2C {100 - split}%</span>
            </div>
          </div>
          <div className="mt-4">
            <RevenueChart data={series} />
          </div>
        </div>

        {/* Low stock + top products */}
        <div className="space-y-6">
          <div className="animate-fade-up rounded-2xl border border-slate-100 bg-white shadow-soft">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h2 className="flex items-center gap-2 text-sm font-extrabold text-navy-900">
                <AlertTriangle className="size-4 text-amber-500" /> Low stock
              </h2>
              <Link href="/admin/inventory?filter=low" className="text-xs font-bold text-brand-700 hover:underline">
                View all
              </Link>
            </div>
            {lowStock.length === 0 ? (
              <p className="px-5 py-6 text-center text-xs text-slate-400">All stock levels healthy 🎉</p>
            ) : (
              <div className="divide-y divide-slate-50">
                {lowStock.map((i) => (
                  <Link
                    key={i.id}
                    href={`/admin/products/${i.product.id}`}
                    className="flex items-center justify-between px-5 py-2.5 text-sm transition-colors hover:bg-amber-50/40"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-navy-900">{i.product.name}</p>
                      <p className="text-[11px] text-slate-400">SKU {i.product.sku}</p>
                    </div>
                    <span className="ml-3 shrink-0 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                      {i.quantity} left
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="animate-fade-up rounded-2xl border border-slate-100 bg-white shadow-soft">
            <h2 className="border-b border-slate-100 px-5 py-4 text-sm font-extrabold text-navy-900">
              Top-selling products
            </h2>
            {topProducts.length === 0 ? (
              <p className="px-5 py-6 text-center text-xs text-slate-400">No sales yet.</p>
            ) : (
              <div className="divide-y divide-slate-50">
                {topProducts.map((p, i) => (
                  <div key={p.productId} className="flex items-center gap-3 px-5 py-2.5 text-sm">
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-brand-50 to-teal-50 text-[11px] font-extrabold text-brand-700">
                      {i + 1}
                    </span>
                    <p className="min-w-0 flex-1 truncate font-semibold text-navy-900">{p.name}</p>
                    <div className="text-right">
                      <p className="text-xs font-extrabold text-navy-900">{formatINR(p._sum.lineTotal ?? 0)}</p>
                      <p className="text-[10px] text-slate-400">{p._sum.quantity} units</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Recent orders */}
      <div className="animate-fade-up rounded-2xl border border-slate-100 bg-white shadow-soft">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h2 className="text-sm font-extrabold text-navy-900">Recent orders</h2>
          <Link
            href="/admin/orders"
            className="group flex items-center gap-1 text-xs font-bold text-brand-700 hover:underline"
          >
            All orders <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50/80 text-left text-[11px] uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-5 py-3 font-bold">Order</th>
                <th className="px-5 py-3 font-bold">Customer</th>
                <th className="px-5 py-3 font-bold">Channel</th>
                <th className="px-5 py-3 font-bold">Status</th>
                <th className="px-5 py-3 text-right font-bold">Total</th>
                <th className="px-5 py-3 font-bold">Placed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {recentOrders.map((o) => (
                <tr key={o.id} className="transition-colors hover:bg-brand-50/30">
                  <td className="px-5 py-3">
                    <Link href={`/admin/orders/${o.id}`} className="font-bold text-brand-700 hover:underline">
                      {o.orderNumber}
                    </Link>
                  </td>
                  <td className="px-5 py-3 font-semibold text-navy-900">{o.user.name}</td>
                  <td className="px-5 py-3">
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600">
                      {o.channel}
                    </span>
                  </td>
                  <td className="px-5 py-3"><OrderStatusBadge status={o.status} /></td>
                  <td className="px-5 py-3 text-right font-extrabold text-navy-900">{formatINR(o.total)}</td>
                  <td className="px-5 py-3 text-xs text-slate-400">{formatDateTime(o.createdAt)}</td>
                </tr>
              ))}
              {recentOrders.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-sm text-slate-400">
                    No orders yet — they&apos;ll appear here as customers buy.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
