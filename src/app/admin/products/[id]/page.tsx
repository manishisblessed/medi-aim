import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth/rbac";
import { db } from "@/lib/db";
import { PageHeader } from "@/components/admin/page-header";
import { ProductForm } from "../product-form";

export const metadata: Metadata = { title: "Edit Product — Admin" };
export const dynamic = "force-dynamic";

export default async function EditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireStaff("products");
  const { id } = await params;

  const [product, categories, brands] = await Promise.all([
    db.product.findUnique({
      where: { id },
      include: {
        images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }] },
        qtyDiscounts: { orderBy: { minQty: "asc" } },
      },
    }),
    db.category.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.brand.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);

  if (!product) notFound();

  return (
    <div className="space-y-6">
      <PageHeader title="Edit Product" description={`SKU ${product.sku} · /products/${product.slug}`} />
      <ProductForm
        categories={categories}
        brands={brands}
        product={{
          id: product.id,
          name: product.name,
          sku: product.sku,
          barcode: product.barcode,
          description: product.description,
          shortDescription: product.shortDescription,
          categoryId: product.categoryId,
          brandId: product.brandId,
          mrp: product.mrp,
          sellingPrice: product.sellingPrice,
          wholesalePrice: product.wholesalePrice,
          gstRate: product.gstRate,
          hsnCode: product.hsnCode,
          minOrderQty: product.minOrderQty,
          b2bMinOrderQty: product.b2bMinOrderQty,
          maxOrderQty: product.maxOrderQty,
          weightGrams: product.weightGrams,
          status: product.status,
          complianceClass: product.complianceClass,
          requiresRx: product.requiresRx,
          complianceNote: product.complianceNote,
          manufacturer: product.manufacturer,
          isFeatured: product.isFeatured,
          isBestseller: product.isBestseller,
          isNewArrival: product.isNewArrival,
          searchKeywords: product.searchKeywords,
          images: product.images.map((i) => i.url),
          specifications: Array.isArray(product.specifications)
            ? (product.specifications as { label: string; value: string }[])
            : [],
          qtyTiers: product.qtyDiscounts.map((t) => ({ minQty: t.minQty, percent: t.percent })),
        }}
      />
    </div>
  );
}
