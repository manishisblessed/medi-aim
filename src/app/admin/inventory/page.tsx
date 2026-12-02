import type { Metadata } from "next";
import Link from "next/link";
import { History } from "lucide-react";
import { requireStaff } from "@/lib/auth/rbac";
import { db } from "@/lib/db";
import type { Prisma } from "@prisma/client";
import { PageHeader } from "@/components/admin/page-header";
import { AdminSearch, FilterTabs } from "@/components/admin/search-input";
import { Pager } from "@/components/admin/pager";
import { AdjustStockButton } from "./inventory-client";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = { title: "Inventory — Admin" };
export const dynamic = "force-dynamic";

const PER_PAGE = 25;

export default async function AdminInventoryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  await requireStaff("inventory");
  const sp = await searchParams;
  const page = Math.max(Number(sp.page) || 1, 1);

  const where: Prisma.InventoryWhereInput = {};
  if (sp.q) {
    where.product = {
      is: {
        OR: [
          { name: { contains: sp.q, mode: "insensitive" } },
          { sku: { contains: sp.q, mode: "insensitive" } },
        ],
      },
    };
  }
  if (sp.filter === "low") {
    where.quantity = { lte: db.inventory.fields.lowStockAt };
  }
  if (sp.filter === "out") where.quantity = { lte: 0 };

  const [rows, total] = await Promise.all([
    db.inventory.findMany({
      where,
      include: {
        product: { select: { id: true, name: true, sku: true } },
        variant: { select: { name: true } },
        warehouse: { select: { name: true, code: true } },
      },
      orderBy: { quantity: "asc" },
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
    }),
    db.inventory.count({ where }),
  ]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Inventory"
        description="Real-time stock across warehouses. Reserved units are held for unpaid orders."
        actions={
          <Link
            href="/admin/inventory/movements"
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-navy-800 shadow-xs transition-all hover:border-brand-300 hover:text-brand-700"
          >
            <History className="size-3.5" /> Movement history
          </Link>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <AdminSearch placeholder="Search product or SKU…" />
        <FilterTabs
          param="filter"
          options={[
            { value: "", label: "All" },
            { value: "low", label: "Low stock" },
            { value: "out", label: "Out of stock" },
          ]}
        />
      </div>

      <div className="animate-fade-up overflow-x-auto rounded-2xl border border-slate-100 bg-white shadow-soft">
        <table className="w-full text-sm">
          <thead className="bg-slate-50/80 text-left text-[11px] uppercase tracking-wider text-slate-400">
            <tr>
              <th className="px-5 py-3 font-bold">Product</th>
              <th className="px-5 py-3 font-bold">Warehouse</th>
              <th className="px-5 py-3 text-right font-bold">On hand</th>
              <th className="px-5 py-3 text-right font-bold">Reserved</th>
              <th className="px-5 py-3 text-right font-bold">Available</th>
              <th className="px-5 py-3 text-right font-bold">Alert at</th>
              <th className="px-5 py-3 text-right font-bold">Adjust</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {rows.map((r) => {
              const available = r.quantity - r.reserved;
              const low = r.quantity <= r.lowStockAt;
              return (
                <tr key={r.id} className="transition-colors hover:bg-brand-50/30">
                  <td className="px-5 py-3">
                    <Link href={`/admin/products/${r.product.id}`} className="font-bold text-navy-900 hover:text-brand-700">
                      {r.product.name}
                    </Link>
                    <p className="text-[11px] text-slate-400">
                      SKU {r.product.sku}
                      {r.variant ? ` · ${r.variant.name}` : ""}
                    </p>
                  </td>
                  <td className="px-5 py-3 text-xs font-semibold text-slate-500">
                    {r.warehouse.name} <span className="text-slate-300">({r.warehouse.code})</span>
                  </td>
                  <td className="px-5 py-3 text-right font-extrabold text-navy-900">{r.quantity}</td>
                  <td className="px-5 py-3 text-right text-amber-600">{r.reserved}</td>
                  <td className="px-5 py-3 text-right">
                    <span className={available <= 0 ? "font-extrabold text-red-500" : low ? "font-extrabold text-amber-600" : "font-bold text-emerald-600"}>
                      {available}
                    </span>
                    {low && <Badge variant="warning" className="ml-2">Low</Badge>}
                  </td>
                  <td className="px-5 py-3 text-right text-xs text-slate-400">{r.lowStockAt}</td>
                  <td className="px-5 py-3 text-right">
                    <AdjustStockButton inventoryId={r.id} productName={r.product.name} current={r.quantity} />
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 && (
              <tr>
                <td colSpan={7} className="px-5 py-12 text-center text-sm text-slate-400">
                  No inventory rows found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Pager page={page} totalPages={Math.max(Math.ceil(total / PER_PAGE), 1)} />
    </div>
  );
}
