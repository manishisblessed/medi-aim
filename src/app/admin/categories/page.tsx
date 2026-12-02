import type { Metadata } from "next";
import { requireStaff } from "@/lib/auth/rbac";
import { db } from "@/lib/db";
import { PageHeader } from "@/components/admin/page-header";
import { CategoriesClient } from "./categories-client";

export const metadata: Metadata = { title: "Categories — Admin" };
export const dynamic = "force-dynamic";

export default async function AdminCategoriesPage() {
  await requireStaff("products");
  const categories = await db.category.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: {
      parent: { select: { name: true } },
      _count: { select: { products: true, children: true } },
    },
  });

  return (
    <div className="space-y-5">
      <PageHeader title="Categories" description="Organise the catalogue. Categories drive storefront navigation." />
      <CategoriesClient
        categories={categories.map((c) => ({
          id: c.id,
          name: c.name,
          slug: c.slug,
          description: c.description,
          icon: c.icon,
          imageUrl: c.imageUrl,
          parentId: c.parentId,
          parentName: c.parent?.name ?? null,
          isActive: c.isActive,
          sortOrder: c.sortOrder,
          productCount: c._count.products,
          childCount: c._count.children,
        }))}
      />
    </div>
  );
}
