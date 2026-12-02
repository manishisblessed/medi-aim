import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { ShopView } from "@/components/storefront/shop-view";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const category = await db.category.findUnique({ where: { slug }, select: { name: true, description: true } });
  return {
    title: category?.name ?? "Category",
    description: category?.description ?? undefined,
  };
}

export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const category = await db.category.findUnique({
    where: { slug },
    select: { name: true, description: true, isActive: true },
  });
  if (!category || !category.isActive) notFound();

  return (
    <ShopView
      basePath={`/categories/${slug}`}
      heading={category.name}
      subheading={category.description ?? undefined}
      lockedCategory={slug}
      filters={{
        q: sp.q,
        category: slug,
        brand: sp.brand,
        inStock: sp.inStock === "1",
        sort: sp.sort as never,
        page: sp.page ? Number(sp.page) : 1,
      }}
    />
  );
}
