import type { Metadata } from "next";
import { ShopView } from "@/components/storefront/shop-view";

export const metadata: Metadata = { title: "Shop All Products" };
export const dynamic = "force-dynamic";

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;

  return (
    <ShopView
      basePath="/shop"
      heading="Shop All Products"
      subheading="Surgical instruments, medical & hospital equipment, diagnostics and consumables — quality assured, GST invoiced."
      filters={{
        q: sp.q,
        category: sp.category,
        brand: sp.brand,
        inStock: sp.inStock === "1",
        sort: sp.sort as never,
        page: sp.page ? Number(sp.page) : 1,
      }}
    />
  );
}
