import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireStaff } from "@/lib/auth/rbac";
import { db } from "@/lib/db";
import { formatDateTime } from "@/lib/utils";
import { PageHeader } from "@/components/admin/page-header";
import { Pager } from "@/components/admin/pager";
import { Badge } from "@/components/ui/badge";
import type { MovementType } from "@prisma/client";

export const metadata: Metadata = { title: "Stock Movements — Admin" };
export const dynamic = "force-dynamic";

const PER_PAGE = 40;

const TYPE_BADGE: Record<MovementType, { label: string; variant: "success" | "warning" | "destructive" | "outline" | "teal" | "navy" }> = {
  PURCHASE: { label: "Purchase", variant: "success" },
  SALE: { label: "Sale", variant: "navy" },
  RETURN: { label: "Return", variant: "teal" },
  ADJUSTMENT: { label: "Adjustment", variant: "warning" },
  RESERVATION: { label: "Reserved", variant: "outline" },
  RELEASE: { label: "Released", variant: "outline" },
};

export default async function MovementsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  await requireStaff("inventory");
  const sp = await searchParams;
  const page = Math.max(Number(sp.page) || 1, 1);

  const [rows, total] = await Promise.all([
    db.stockMovement.findMany({
      include: {
        product: { select: { name: true, sku: true } },
        warehouse: { select: { code: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
    }),
    db.stockMovement.count(),
  ]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Stock Movements"
        description="Complete audit trail of every stock change."
        actions={
          <Link
            href="/admin/inventory"
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-navy-800 shadow-xs hover:border-brand-300 hover:text-brand-700"
          >
            <ArrowLeft className="size-3.5" /> Back to inventory
          </Link>
        }
      />

      <div className="animate-fade-up overflow-x-auto rounded-2xl border border-slate-100 bg-white shadow-soft">
        <table className="w-full text-sm">
          <thead className="bg-slate-50/80 text-left text-[11px] uppercase tracking-wider text-slate-400">
            <tr>
              <th className="px-5 py-3 font-bold">When</th>
              <th className="px-5 py-3 font-bold">Product</th>
              <th className="px-5 py-3 font-bold">Type</th>
              <th className="px-5 py-3 text-right font-bold">Qty</th>
              <th className="px-5 py-3 font-bold">Warehouse</th>
              <th className="px-5 py-3 font-bold">Reference / note</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {rows.map((m) => {
              const tb = TYPE_BADGE[m.type];
              return (
                <tr key={m.id} className="transition-colors hover:bg-brand-50/30">
                  <td className="px-5 py-3 text-xs text-slate-400">{formatDateTime(m.createdAt)}</td>
                  <td className="px-5 py-3">
                    <p className="font-semibold text-navy-900">{m.product.name}</p>
                    <p className="text-[11px] text-slate-400">SKU {m.product.sku}</p>
                  </td>
                  <td className="px-5 py-3"><Badge variant={tb.variant}>{tb.label}</Badge></td>
                  <td className={`px-5 py-3 text-right font-extrabold ${m.quantity > 0 ? "text-emerald-600" : "text-red-500"}`}>
                    {m.quantity > 0 ? `+${m.quantity}` : m.quantity}
                  </td>
                  <td className="px-5 py-3 text-xs font-semibold text-slate-500">{m.warehouse.code}</td>
                  <td className="px-5 py-3 text-xs text-slate-500">
                    {m.reference && <span className="font-bold text-navy-800">{m.reference}</span>}
                    {m.note && <span className="ml-1">{m.note}</span>}
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 && (
              <tr>
                <td colSpan={6} className="px-5 py-12 text-center text-sm text-slate-400">
                  No movements recorded yet.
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
