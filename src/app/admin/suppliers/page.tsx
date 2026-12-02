import type { Metadata } from "next";
import { requireStaff } from "@/lib/auth/rbac";
import { db } from "@/lib/db";
import { formatINR, formatDate } from "@/lib/utils";
import { PageHeader } from "@/components/admin/page-header";
import { SuppliersClient } from "./suppliers-client";

export const metadata: Metadata = { title: "Suppliers — Admin" };
export const dynamic = "force-dynamic";

export default async function SuppliersPage() {
  await requireStaff("inventory");

  const [suppliers, products, purchases] = await Promise.all([
    db.supplier.findMany({
      orderBy: { name: "asc" },
      include: { _count: { select: { purchases: true } } },
    }),
    db.product.findMany({
      where: { status: { not: "INACTIVE" } },
      select: { id: true, name: true, sku: true },
      orderBy: { name: "asc" },
      take: 500,
    }),
    db.purchaseEntry.findMany({
      orderBy: { createdAt: "desc" },
      take: 15,
      include: { supplier: { select: { name: true } } },
    }),
  ]);

  return (
    <div className="space-y-5">
      <PageHeader title="Suppliers & Purchases" description="Manage vendors and record incoming stock." />
      <SuppliersClient
        suppliers={suppliers.map((s) => ({
          id: s.id,
          name: s.name,
          email: s.email,
          phone: s.phone,
          gstin: s.gstin,
          address: s.address,
          purchaseCount: s._count.purchases,
        }))}
        products={products}
        purchases={purchases.map((p) => ({
          id: p.id,
          supplierName: p.supplier.name,
          invoiceNo: p.invoiceNo,
          totalAmount: formatINR(p.totalAmount),
          lines: Array.isArray(p.items) ? (p.items as unknown[]).length : 0,
          date: formatDate(p.createdAt),
        }))}
      />
    </div>
  );
}
