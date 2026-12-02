import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff } from "@/lib/auth/rbac";
import { db } from "@/lib/db";
import { formatINR, formatDateTime } from "@/lib/utils";
import type { Prisma, OrderStatus } from "@prisma/client";
import { PageHeader } from "@/components/admin/page-header";
import { AdminSearch, FilterTabs } from "@/components/admin/search-input";
import { Pager } from "@/components/admin/pager";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/order-status-badge";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = { title: "Orders — Admin" };
export const dynamic = "force-dynamic";

const PER_PAGE = 25;

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  await requireStaff("orders");
  const sp = await searchParams;
  const page = Math.max(Number(sp.page) || 1, 1);

  const where: Prisma.OrderWhereInput = {};
  if (sp.q) {
    where.OR = [
      { orderNumber: { contains: sp.q, mode: "insensitive" } },
      { user: { is: { name: { contains: sp.q, mode: "insensitive" } } } },
      { user: { is: { email: { contains: sp.q, mode: "insensitive" } } } },
    ];
  }
  if (sp.status) where.status = sp.status as OrderStatus;
  if (sp.channel === "B2B" || sp.channel === "B2C") where.channel = sp.channel;

  const [orders, total] = await Promise.all([
    db.order.findMany({
      where,
      include: {
        user: { select: { name: true, email: true } },
        payments: { orderBy: { createdAt: "desc" }, take: 1 },
        _count: { select: { items: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
    }),
    db.order.count({ where }),
  ]);

  return (
    <div className="space-y-5">
      <PageHeader title="Orders" description={`${total} orders`} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <AdminSearch placeholder="Search order #, customer…" />
        <div className="flex flex-wrap gap-2">
          <FilterTabs
            param="channel"
            options={[
              { value: "", label: "All" },
              { value: "B2C", label: "B2C" },
              { value: "B2B", label: "B2B" },
            ]}
          />
          <FilterTabs
            options={[
              { value: "", label: "Any status" },
              { value: "PENDING_PAYMENT", label: "Pending" },
              { value: "CONFIRMED", label: "Confirmed" },
              { value: "PROCESSING", label: "Processing" },
              { value: "SHIPPED", label: "Shipped" },
              { value: "DELIVERED", label: "Delivered" },
              { value: "CANCELLED", label: "Cancelled" },
            ]}
          />
        </div>
      </div>

      <div className="animate-fade-up overflow-x-auto rounded-2xl border border-slate-100 bg-white shadow-soft">
        <table className="w-full text-sm">
          <thead className="bg-slate-50/80 text-left text-[11px] uppercase tracking-wider text-slate-400">
            <tr>
              <th className="px-5 py-3 font-bold">Order</th>
              <th className="px-5 py-3 font-bold">Customer</th>
              <th className="px-5 py-3 font-bold">Items</th>
              <th className="px-5 py-3 font-bold">Payment</th>
              <th className="px-5 py-3 font-bold">Status</th>
              <th className="px-5 py-3 text-right font-bold">Total</th>
              <th className="px-5 py-3 font-bold">Placed</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {orders.map((o) => (
              <tr key={o.id} className="transition-colors hover:bg-brand-50/30">
                <td className="px-5 py-3">
                  <Link href={`/admin/orders/${o.id}`} className="font-bold text-brand-700 hover:underline">
                    {o.orderNumber}
                  </Link>
                  <Badge variant={o.channel === "B2B" ? "navy" : "outline"} className="ml-2">
                    {o.channel}
                  </Badge>
                </td>
                <td className="px-5 py-3">
                  <p className="font-semibold text-navy-900">{o.user.name}</p>
                  <p className="text-[11px] text-slate-400">{o.user.email}</p>
                </td>
                <td className="px-5 py-3 text-xs font-semibold text-slate-500">{o._count.items}</td>
                <td className="px-5 py-3">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-bold uppercase text-slate-400">{o.paymentMethod}</span>
                    {o.payments[0] && <PaymentStatusBadge status={o.payments[0].status} />}
                  </div>
                </td>
                <td className="px-5 py-3"><OrderStatusBadge status={o.status} /></td>
                <td className="px-5 py-3 text-right font-extrabold text-navy-900">{formatINR(o.total)}</td>
                <td className="px-5 py-3 text-xs text-slate-400">{formatDateTime(o.createdAt)}</td>
              </tr>
            ))}
            {orders.length === 0 && (
              <tr>
                <td colSpan={7} className="px-5 py-12 text-center text-sm text-slate-400">No orders found.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Pager page={page} totalPages={Math.max(Math.ceil(total / PER_PAGE), 1)} />
    </div>
  );
}
