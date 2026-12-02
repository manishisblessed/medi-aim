import type { Metadata } from "next";
import { ShopView } from "@/components/storefront/shop-view";

export const metadata: Metadata = { title: "Search" };
export const dynamic = "force-dynamic";

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  const q = sp.q?.trim() ?? "";

  return (
    <ShopView
      basePath="/search"
      heading={q ? `Results for “${q}”` : "Search"}
      subheading={q ? undefined : "Type something in the search bar to find products."}
      filters={{
        q,
        category: sp.category,
        brand: sp.brand,
        inStock: sp.inStock === "1",
        sort: sp.sort as never,
        page: sp.page ? Number(sp.page) : 1,
      }}
    />
  );
}
