import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { ImageOff, Plus } from "lucide-react";
import { requireStaff } from "@/lib/auth/rbac";
import { db } from "@/lib/db";
import { formatINR } from "@/lib/utils";
import type { Prisma, ProductStatus } from "@prisma/client";
import { PageHeader } from "@/components/admin/page-header";
import { AdminSearch, FilterTabs } from "@/components/admin/search-input";
import { Pager } from "@/components/admin/pager";
import { Badge } from "@/components/ui/badge";
import { ProductRowActions, ImportCsvButton } from "./product-actions";

export const metadata: Metadata = { title: "Products — Admin" };
export const dynamic = "force-dynamic";

const PER_PAGE = 20;

const STATUS_BADGE: Record<ProductStatus, { label: string; variant: "success" | "warning" | "outline" | "destructive" }> = {
  ACTIVE: { label: "Active", variant: "success" },
  DRAFT: { label: "Draft", variant: "outline" },
  INACTIVE: { label: "Inactive", variant: "warning" },
  COMPLIANCE_HOLD: { label: "Compliance Hold", variant: "destructive" },
};

export default async function AdminProductsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  await requireStaff("products");
  const sp = await searchParams;
  const page = Math.max(Number(sp.page) || 1, 1);

  const where: Prisma.ProductWhereInput = {};
  if (sp.q) {
    where.OR = [
      { name: { contains: sp.q, mode: "insensitive" } },
      { sku: { contains: sp.q, mode: "insensitive" } },
    ];
  }
  if (sp.status) where.status = sp.status as ProductStatus;

  const [products, total] = await Promise.all([
    db.product.findMany({
      where,
      include: {
        images: { where: { isPrimary: true }, take: 1 },
        category: { select: { name: true } },
        inventory: { select: { quantity: true, reserved: true } },
      },
      orderBy: { updatedAt: "desc" },
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
    }),
    db.product.count({ where }),
  ]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Products"
        description={`${total} products in catalogue`}
        actions={
          <>
            <a
              href="/admin/products/export"
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-navy-800 shadow-xs transition-all hover:border-brand-300 hover:text-brand-700"
            >
              Export CSV
            </a>
            <ImportCsvButton />
            <Link
              href="/admin/products/new"
              className="btn-gradient flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white shadow-soft"
            >
              <Plus className="size-3.5" /> New product
            </Link>
          </>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <AdminSearch placeholder="Search name or SKU…" />
        <FilterTabs
          options={[
            { value: "", label: "All" },
            { value: "ACTIVE", label: "Active" },
            { value: "DRAFT", label: "Draft" },
            { value: "INACTIVE", label: "Inactive" },
            { value: "COMPLIANCE_HOLD", label: "Compliance" },
          ]}
        />
      </div>

      <div className="animate-fade-up overflow-x-auto rounded-2xl border border-slate-100 bg-white shadow-soft">
        <table className="w-full text-sm">
          <thead className="bg-slate-50/80 text-left text-[11px] uppercase tracking-wider text-slate-400">
            <tr>
              <th className="px-5 py-3 font-bold">Product</th>
              <th className="px-5 py-3 font-bold">Category</th>
              <th className="px-5 py-3 text-right font-bold">Retail / Wholesale</th>
              <th className="px-5 py-3 text-right font-bold">Stock</th>
              <th className="px-5 py-3 font-bold">Status</th>
              <th className="px-5 py-3 font-bold">Flags</th>
              <th className="px-5 py-3 text-right font-bold">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {products.map((p) => {
              const stock = p.inventory.reduce((n, i) => n + i.quantity - i.reserved, 0);
              const sb = STATUS_BADGE[p.status];
              return (
                <tr key={p.id} className="transition-colors hover:bg-brand-50/30">
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-3">
                      <span className="relative size-11 shrink-0 overflow-hidden rounded-lg border border-slate-100 bg-slate-50">
                        {p.images[0] ? (
                          <Image src={p.images[0].url} alt="" fill sizes="44px" className="object-contain p-1" />
                        ) : (
                          <ImageOff className="m-auto mt-3 size-4 text-slate-200" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <Link
                          href={`/admin/products/${p.id}`}
                          className="block max-w-72 truncate font-bold text-navy-900 hover:text-brand-700"
                        >
                          {p.name}
                        </Link>
                        <p className="text-[11px] text-slate-400">SKU {p.sku}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-3 text-xs font-semibold text-slate-500">{p.category.name}</td>
                  <td className="px-5 py-3 text-right">
                    <p className="font-extrabold text-navy-900">{formatINR(p.sellingPrice)}</p>
                    <p className="text-[11px] text-slate-400">
                      {p.wholesalePrice ? `B2B ${formatINR(p.wholesalePrice)}` : "—"}
                    </p>
                  </td>
                  <td className="px-5 py-3 text-right">
                    <span className={stock <= 10 ? "font-extrabold text-amber-600" : "font-bold text-navy-900"}>
                      {stock}
                    </span>
                  </td>
                  <td className="px-5 py-3">
                    <Badge variant={sb.variant}>{sb.label}</Badge>
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex flex-wrap gap-1">
                      {p.isFeatured && <Badge variant="default">Featured</Badge>}
                      {p.isBestseller && <Badge variant="warning">Bestseller</Badge>}
                      {p.isNewArrival && <Badge variant="teal">New</Badge>}
                    </div>
                  </td>
                  <td className="px-5 py-3 text-right">
                    <ProductRowActions productId={p.id} slug={p.slug} />
                  </td>
                </tr>
              );
            })}
            {products.length === 0 && (
              <tr>
                <td colSpan={7} className="px-5 py-12 text-center text-sm text-slate-400">
                  No products match. Try a different search or add your first product.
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
