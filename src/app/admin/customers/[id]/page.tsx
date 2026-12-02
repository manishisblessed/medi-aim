import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Building2, Mail, MapPin, Phone } from "lucide-react";
import { requireStaff } from "@/lib/auth/rbac";
import { db } from "@/lib/db";
import { formatINR, formatDate, formatDateTime } from "@/lib/utils";
import { PageHeader } from "@/components/admin/page-header";
import { Badge } from "@/components/ui/badge";
import { B2BStatusBadge, OrderStatusBadge } from "@/components/order-status-badge";
import { SuspendToggle, NegotiatedPriceEditor } from "./customer-actions";

export const metadata: Metadata = { title: "Customer — Admin" };
export const dynamic = "force-dynamic";

export default async function AdminCustomerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireStaff("customers");
  const { id } = await params;

  const customer = await db.user.findUnique({
    where: { id },
    include: {
      businessProfile: true,
      addresses: { orderBy: { isDefault: "desc" } },
      orders: {
        orderBy: { createdAt: "desc" },
        take: 20,
        select: { id: true, orderNumber: true, status: true, total: true, createdAt: true, channel: true },
      },
      priceLists: { include: { product: { select: { name: true, sku: true } } } },
    },
  });
  if (!customer || !["B2C_CUSTOMER", "B2B_CUSTOMER"].includes(customer.role)) notFound();

  const totalSpend = await db.order.aggregate({
    where: { userId: id, status: { notIn: ["CANCELLED", "PENDING_PAYMENT"] } },
    _sum: { total: true },
    _count: true,
  });

  const products = await db.product.findMany({
    where: { status: "ACTIVE" },
    select: { id: true, name: true, sku: true, sellingPrice: true },
    orderBy: { name: "asc" },
    take: 500,
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title={customer.name}
        description={`Customer since ${formatDate(customer.createdAt)}`}
        actions={
          <>
            <Link
              href="/admin/customers"
              className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-navy-800 shadow-xs hover:border-brand-300 hover:text-brand-700"
            >
              <ArrowLeft className="size-3.5" /> All customers
            </Link>
            <SuspendToggle userId={customer.id} suspended={customer.status === "SUSPENDED"} />
          </>
        }
      />

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6">
          {/* Profile card */}
          <section className="animate-fade-up rounded-2xl border border-slate-100 bg-white p-5 shadow-soft">
            <div className="flex items-center gap-3">
              <span className="flex size-12 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-600 to-accent-500 text-lg font-extrabold text-white">
                {customer.name.charAt(0).toUpperCase()}
              </span>
              <div>
                <div className="flex items-center gap-2">
                  <Badge variant={customer.role === "B2B_CUSTOMER" ? "navy" : "outline"}>
                    {customer.role === "B2B_CUSTOMER" ? "B2B" : "B2C"}
                  </Badge>
                  <Badge variant={customer.status === "ACTIVE" ? "success" : "destructive"}>
                    {customer.status}
                  </Badge>
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  {customer.emailVerified ? "Email verified" : "Email not verified"}
                </p>
              </div>
            </div>
            <div className="mt-4 space-y-2 text-sm">
              <p className="flex items-center gap-2 text-slate-600">
                <Mail className="size-4 text-slate-300" /> {customer.email}
              </p>
              {customer.phone && (
                <p className="flex items-center gap-2 text-slate-600">
                  <Phone className="size-4 text-slate-300" /> {customer.phone}
                </p>
              )}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 border-t border-dashed border-slate-100 pt-4 text-center">
              <div>
                <p className="text-xl font-extrabold text-navy-900">{totalSpend._count}</p>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Orders</p>
              </div>
              <div>
                <p className="text-xl font-extrabold text-navy-900">{formatINR(totalSpend._sum.total ?? 0)}</p>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Lifetime value</p>
              </div>
            </div>
          </section>

          {/* Business profile */}
          {customer.businessProfile && (
            <section className="animate-fade-up rounded-2xl border border-slate-100 bg-white p-5 shadow-soft">
              <h2 className="flex items-center gap-2 text-sm font-extrabold text-navy-900">
                <Building2 className="size-4 text-brand-600" /> Business profile
              </h2>
              <div className="mt-3 space-y-1.5 text-sm">
                <p className="font-bold text-navy-900">{customer.businessProfile.businessName}</p>
                <p className="text-xs text-slate-500">
                  {customer.businessProfile.businessType.replaceAll("_", " ")}
                </p>
                {customer.businessProfile.gstin && (
                  <p className="text-xs text-slate-500">GSTIN: <b>{customer.businessProfile.gstin}</b></p>
                )}
                {customer.businessProfile.drugLicenseNo && (
                  <p className="text-xs text-slate-500">Drug license: {customer.businessProfile.drugLicenseNo}</p>
                )}
                <div className="pt-1">
                  <B2BStatusBadge status={customer.businessProfile.status} />
                </div>
              </div>
            </section>
          )}

          {/* Addresses */}
          <section className="animate-fade-up rounded-2xl border border-slate-100 bg-white p-5 shadow-soft">
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-navy-900">
              <MapPin className="size-4 text-brand-600" /> Addresses
            </h2>
            {customer.addresses.length === 0 ? (
              <p className="mt-3 text-xs text-slate-400">No saved addresses.</p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {customer.addresses.map((a) => (
                  <p key={a.id} className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs leading-relaxed text-slate-600">
                    <b className="text-navy-900">{a.label}{a.isDefault ? " · default" : ""}:</b> {a.line1}, {a.city},{" "}
                    {a.state} — {a.pincode}
                  </p>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Orders + pricing */}
        <div className="space-y-6 xl:col-span-2">
          {customer.role === "B2B_CUSTOMER" && (
            <section className="animate-fade-up rounded-2xl border border-slate-100 bg-white p-5 shadow-soft">
              <NegotiatedPriceEditor
                userId={customer.id}
                products={products}
                existing={customer.priceLists.map((p) => ({
                  productId: p.productId,
                  productName: p.product.name,
                  sku: p.product.sku,
                  price: p.price,
                  minQty: p.minQty,
                }))}
              />
            </section>
          )}

          <section className="animate-fade-up rounded-2xl border border-slate-100 bg-white shadow-soft">
            <h2 className="border-b border-slate-100 px-5 py-4 text-sm font-extrabold text-navy-900">
              Purchase history
            </h2>
            {customer.orders.length === 0 ? (
              <p className="px-5 py-10 text-center text-sm text-slate-400">No orders yet.</p>
            ) : (
              <div className="divide-y divide-slate-50">
                {customer.orders.map((o) => (
                  <Link
                    key={o.id}
                    href={`/admin/orders/${o.id}`}
                    className="flex items-center justify-between px-5 py-3 transition-colors hover:bg-brand-50/30"
                  >
                    <div>
                      <p className="text-sm font-bold text-brand-700">{o.orderNumber}</p>
                      <p className="text-[11px] text-slate-400">
                        {formatDateTime(o.createdAt)} · {o.channel}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <OrderStatusBadge status={o.status} />
                      <span className="text-sm font-extrabold text-navy-900">{formatINR(o.total)}</span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
