import type { Metadata } from "next";
import { Heart } from "lucide-react";
import { getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { productCardInclude, toCardData } from "@/lib/catalog";
import { ProductCard } from "@/components/storefront/product-card";
import { EmptyState } from "@/components/ui/empty-state";
import { Stagger, StaggerItem } from "@/components/motion";
import { Reveal } from "@/components/motion";

export const metadata: Metadata = { title: "Wishlist" };
export const dynamic = "force-dynamic";

export default async function WishlistPage() {
  const user = await getCurrentUser();

  if (!user) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <EmptyState
          icon={Heart}
          title="Log in to see your wishlist"
          description="Save products you love and find them here anytime."
          actionLabel="Log in"
          actionHref="/login?next=/wishlist"
        />
      </div>
    );
  }

  const items = await db.wishlistItem.findMany({
    where: { userId: user.id },
    orderBy: { addedAt: "desc" },
    include: { product: { include: productCardInclude } },
  });

  const isB2B = user.role === "B2B_CUSTOMER" && user.businessProfile?.status === "APPROVED";

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <Reveal>
        <h1 className="text-3xl font-extrabold tracking-tight text-navy-900">My Wishlist</h1>
        <p className="mt-1.5 text-sm text-slate-500">{items.length} saved products</p>
        <span className="mt-3 block h-1 w-16 rounded-full bg-gradient-to-r from-brand-600 to-accent-400" />
      </Reveal>

      {items.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            icon={Heart}
            title="Your wishlist is empty"
            description="Tap the heart on any product to save it here."
            actionLabel="Browse products"
            actionHref="/shop"
          />
        </div>
      ) : (
        <Stagger className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
          {items.map((item) => (
            <StaggerItem key={item.id}>
              <ProductCard product={toCardData(item.product)} isB2B={isB2B} wishlisted />
            </StaggerItem>
          ))}
        </Stagger>
      )}
    </div>
  );
}
