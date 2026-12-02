import type { Metadata } from "next";
import { requireStaff } from "@/lib/auth/rbac";
import { db } from "@/lib/db";
import { PageHeader } from "@/components/admin/page-header";
import { BrandsClient } from "./brands-client";

export const metadata: Metadata = { title: "Brands — Admin" };
export const dynamic = "force-dynamic";

export default async function AdminBrandsPage() {
  await requireStaff("products");
  const brands = await db.brand.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { products: true } } },
  });

  return (
    <div className="space-y-5">
      <PageHeader title="Brands" description="Manufacturers and brands carried in the catalogue." />
      <BrandsClient
        brands={brands.map((b) => ({
          id: b.id,
          name: b.name,
          slug: b.slug,
          logoUrl: b.logoUrl,
          isActive: b.isActive,
          featured: b.featured,
          productCount: b._count.products,
        }))}
      />
    </div>
  );
}
