import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { Package, ChevronRight, ImageOff } from "lucide-react";
import { requireUser } from "@/lib/auth/rbac";
import { db } from "@/lib/db";
import { formatINR, formatDate } from "@/lib/utils";
import { OrderStatusBadge } from "@/components/order-status-badge";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata: Metadata = { title: "My Orders" };
export const dynamic = "force-dynamic";

export default async function OrdersPage() {
  const user = await requireUser("/account/orders");
  const orders = await db.order.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    include: { items: { take: 3 } },
    take: 50,
  });

  if (orders.length === 0) {
    return (
      <EmptyState
        icon={Package}
        title="No orders yet"
        description="Your orders will show up here once you place them."
        actionLabel="Start shopping"
        actionHref="/shop"
      />
    );
  }

  return (
    <div className="space-y-4">
      {orders.map((order, idx) => (
        <Link
          key={order.id}
          href={`/account/orders/${order.id}`}
          className="card-lift group block animate-fade-up rounded-2xl border border-slate-100 bg-white p-5 shadow-soft"
          style={{ animationDelay: `${Math.min(idx * 60, 400)}ms` }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-extrabold text-navy-900">{order.orderNumber}</p>
              <p className="mt-0.5 text-xs text-slate-400">
                {formatDate(order.createdAt)} · {order.items.length}
                {order.items.length === 3 ? "+" : ""} item(s) · {order.paymentMethod}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <OrderStatusBadge status={order.status} />
              <p className="text-base font-extrabold text-navy-900">{formatINR(order.total)}</p>
              <ChevronRight className="size-4 text-slate-300 transition-transform duration-300 group-hover:translate-x-1 group-hover:text-brand-600" />
            </div>
          </div>
          <div className="mt-4 flex gap-2">
            {order.items.map((item) => (
              <span
                key={item.id}
                className="relative size-14 overflow-hidden rounded-xl border border-slate-100 bg-slate-50"
              >
                {item.imageUrl ? (
                  <Image src={item.imageUrl} alt={item.name} fill sizes="56px" className="object-contain p-1.5" />
                ) : (
                  <ImageOff className="m-auto mt-4 size-5 text-slate-200" />
                )}
              </span>
            ))}
          </div>
        </Link>
      ))}
    </div>
  );
}
