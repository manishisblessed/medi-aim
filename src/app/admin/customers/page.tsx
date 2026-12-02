import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff } from "@/lib/auth/rbac";
import { db } from "@/lib/db";
import { formatINR, formatDate } from "@/lib/utils";
import type { Prisma } from "@prisma/client";
import { PageHeader } from "@/components/admin/page-header";
import { AdminSearch, FilterTabs } from "@/components/admin/search-input";
import { Pager } from "@/components/admin/pager";
import { Badge } from "@/components/ui/badge";
import { B2BStatusBadge } from "@/components/order-status-badge";

export const metadata: Metadata = { title: "Customers — Admin" };
export const dynamic = "force-dynamic";

const PER_PAGE = 25;

export default async function AdminCustomersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  await requireStaff("customers");
  const sp = await searchParams;
  const page = Math.max(Number(sp.page) || 1, 1);

  const where: Prisma.UserWhereInput = {
    role: { in: ["B2C_CUSTOMER", "B2B_CUSTOMER"] },
  };
  if (sp.q) {
    where.OR = [
      { name: { contains: sp.q, mode: "insensitive" } },
      { email: { contains: sp.q, mode: "insensitive" } },
      { phone: { contains: sp.q } },
      { businessProfile: { is: { businessName: { contains: sp.q, mode: "insensitive" } } } },
    ];
  }
  if (sp.type === "b2b") where.role = "B2B_CUSTOMER";
  if (sp.type === "b2c") where.role = "B2C_CUSTOMER";
  if (sp.type === "suspended") where.status = "SUSPENDED";

  const [customers, total] = await Promise.all([
    db.user.findMany({
      where,
      include: {
        businessProfile: { select: { businessName: true, status: true } },
        orders: {
          where: { status: { notIn: ["CANCELLED", "PENDING_PAYMENT"] } },
          select: { total: true },
        },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
    }),
    db.user.count({ where }),
  ]);

  return (
    <div className="space-y-5">
      <PageHeader title="Customers" description={`${total} registered customers`} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <AdminSearch placeholder="Search name, email, phone, business…" />
        <FilterTabs
          param="type"
          options={[
            { value: "", label: "All" },
            { value: "b2c", label: "B2C" },
            { value: "b2b", label: "B2B" },
            { value: "suspended", label: "Suspended" },
          ]}
        />
      </div>

      <div className="animate-fade-up overflow-x-auto rounded-2xl border border-slate-100 bg-white shadow-soft">
        <table className="w-full text-sm">
          <thead className="bg-slate-50/80 text-left text-[11px] uppercase tracking-wider text-slate-400">
            <tr>
              <th className="px-5 py-3 font-bold">Customer</th>
              <th className="px-5 py-3 font-bold">Type</th>
              <th className="px-5 py-3 font-bold">Account</th>
              <th className="px-5 py-3 text-right font-bold">Orders</th>
              <th className="px-5 py-3 text-right font-bold">Lifetime value</th>
              <th className="px-5 py-3 font-bold">Joined</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {customers.map((c) => {
              const ltv = c.orders.reduce((n, o) => n + o.total, 0);
              return (
                <tr key={c.id} className="transition-colors hover:bg-brand-50/30">
                  <td className="px-5 py-3">
                    <Link href={`/admin/customers/${c.id}`} className="font-bold text-navy-900 hover:text-brand-700">
                      {c.name}
                    </Link>
                    <p className="text-[11px] text-slate-400">{c.email}{c.phone ? ` · ${c.phone}` : ""}</p>
                    {c.businessProfile && (
                      <p className="text-[11px] font-semibold text-brand-700">{c.businessProfile.businessName}</p>
                    )}
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-1.5">
                      <Badge variant={c.role === "B2B_CUSTOMER" ? "navy" : "outline"}>
                        {c.role === "B2B_CUSTOMER" ? "B2B" : "B2C"}
                      </Badge>
                      {c.businessProfile && <B2BStatusBadge status={c.businessProfile.status} />}
                    </div>
                  </td>
                  <td className="px-5 py-3">
                    <Badge variant={c.status === "ACTIVE" ? "success" : "destructive"}>{c.status}</Badge>
                  </td>
                  <td className="px-5 py-3 text-right font-bold text-navy-900">{c.orders.length}</td>
                  <td className="px-5 py-3 text-right font-extrabold text-navy-900">{formatINR(ltv)}</td>
                  <td className="px-5 py-3 text-xs text-slate-400">{formatDate(c.createdAt)}</td>
                </tr>
              );
            })}
            {customers.length === 0 && (
              <tr><td colSpan={6} className="px-5 py-12 text-center text-sm text-slate-400">No customers found.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <Pager page={page} totalPages={Math.max(Math.ceil(total / PER_PAGE), 1)} />
    </div>
  );
}
