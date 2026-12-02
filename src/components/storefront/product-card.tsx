import Link from "next/link";
import Image from "next/image";
import { Star, ImageOff } from "lucide-react";
import { formatINR, discountPercent, cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { AddToCartButton } from "./add-to-cart-button";
import { WishlistButton } from "./wishlist-button";

export interface ProductCardData {
  id: string;
  name: string;
  slug: string;
  mrp: number;
  sellingPrice: number;
  wholesalePrice?: number | null;
  minOrderQty: number;
  b2bMinOrderQty: number;
  avgRating: number;
  reviewCount: number;
  isBestseller?: boolean;
  isNewArrival?: boolean;
  imageUrl?: string | null;
  brandName?: string | null;
  inStock: boolean;
}

export function ProductCard({
  product,
  isB2B = false,
  wishlisted = false,
  priority = false,
}: {
  product: ProductCardData;
  isB2B?: boolean;
  wishlisted?: boolean;
  priority?: boolean;
}) {
  const price = isB2B && product.wholesalePrice ? product.wholesalePrice : product.sellingPrice;
  const off = discountPercent(product.mrp, price);
  const minQty = isB2B ? product.b2bMinOrderQty : product.minOrderQty;

  return (
    <div className="card-lift group relative flex h-full flex-col overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-soft">
      {/* badges */}
      <div className="absolute left-3 top-3 z-10 flex flex-col gap-1.5">
        {off > 0 && <Badge variant="gradient">{off}% OFF</Badge>}
        {product.isBestseller && <Badge variant="warning">Bestseller</Badge>}
        {product.isNewArrival && !product.isBestseller && <Badge variant="teal">New</Badge>}
      </div>

      <div className="absolute right-3 top-3 z-10 translate-y-1 opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
        <WishlistButton productId={product.id} initial={wishlisted} />
      </div>

      {/* image */}
      <Link
        href={`/products/${product.slug}`}
        className="relative block aspect-square overflow-hidden bg-gradient-to-br from-slate-50 to-brand-50/40"
      >
        {product.imageUrl ? (
          <Image
            src={product.imageUrl}
            alt={product.name}
            fill
            priority={priority}
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            className="object-contain p-5 transition-transform duration-500 ease-out group-hover:scale-[1.08]"
          />
        ) : (
          <span className="flex h-full items-center justify-center">
            <ImageOff className="size-10 text-slate-200" />
          </span>
        )}
        {!product.inStock && (
          <span className="absolute inset-x-0 bottom-0 bg-navy-900/85 py-1.5 text-center text-xs font-bold uppercase tracking-wider text-white backdrop-blur-sm">
            Out of stock
          </span>
        )}
      </Link>

      {/* body */}
      <div className="flex flex-1 flex-col p-4">
        {product.brandName && (
          <p className="text-[11px] font-semibold uppercase tracking-wider text-brand-600">
            {product.brandName}
          </p>
        )}
        <Link
          href={`/products/${product.slug}`}
          className="mt-1 line-clamp-2 text-sm font-semibold leading-snug text-navy-900 transition-colors hover:text-brand-700"
        >
          {product.name}
        </Link>

        {product.reviewCount > 0 && (
          <span className="mt-1.5 inline-flex items-center gap-1 text-xs text-slate-500">
            <Star className="size-3.5 fill-amber-400 text-amber-400" />
            <b className="text-navy-800">{product.avgRating.toFixed(1)}</b> ({product.reviewCount})
          </span>
        )}

        <div className="mt-auto pt-3">
          <div className="flex items-baseline gap-2">
            <span className="text-lg font-extrabold tracking-tight text-navy-900">
              {formatINR(price)}
            </span>
            {off > 0 && (
              <span className="text-xs text-slate-400 line-through">{formatINR(product.mrp)}</span>
            )}
          </div>
          <p className={cn("mt-0.5 text-[11px] text-slate-400", minQty <= 1 && "invisible")}>
            Min. order: {minQty} units {isB2B && product.wholesalePrice ? "· wholesale" : ""}
          </p>
          <AddToCartButton
            productId={product.id}
            disabled={!product.inStock}
            quantity={minQty}
            className="mt-2.5 w-full"
          />
        </div>
      </div>
    </div>
  );
}
