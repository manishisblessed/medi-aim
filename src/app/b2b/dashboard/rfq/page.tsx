import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireApprovedB2B } from "@/lib/auth/rbac";
import { db } from "@/lib/db";
import { RfqForm } from "./rfq-form";

export const metadata: Metadata = { title: "Request for Quotation" };
export const dynamic = "force-dynamic";

export default async function RfqPage() {
  const user = await requireApprovedB2B();
  if (!user) redirect("/b2b");

  const products = await db.product.findMany({
    where: { status: "ACTIVE" },
    select: {
      id: true,
      name: true,
      sku: true,
      sellingPrice: true,
      wholesalePrice: true,
      b2bMinOrderQty: true,
    },
    orderBy: { name: "asc" },
    take: 500,
  });

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <div className="animate-fade-up">
        <h1 className="text-2xl font-extrabold tracking-tight text-navy-900">Request for Quotation</h1>
        <p className="mt-1.5 text-sm text-slate-500">
          Add products and quantities — our sales desk responds with negotiated prices, usually
          within one business day.
        </p>
        <span className="mt-3 block h-1 w-16 rounded-full bg-gradient-to-r from-brand-600 to-accent-400" />
      </div>
      <div className="mt-8">
        <RfqForm
          products={products.map((p) => ({
            id: p.id,
            name: p.name,
            sku: p.sku,
            basePrice: p.wholesalePrice ?? p.sellingPrice,
            minQty: p.b2bMinOrderQty,
          }))}
        />
      </div>
    </div>
  );
}
