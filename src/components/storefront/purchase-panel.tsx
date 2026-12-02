"use client";

import * as React from "react";
import { Minus, Plus } from "lucide-react";
import { cn, formatINR } from "@/lib/utils";
import { AddToCartButton } from "./add-to-cart-button";
import { WishlistButton } from "./wishlist-button";

interface Variant {
  id: string;
  name: string;
  sellingPrice: number | null;
  wholesalePrice: number | null;
  mrp: number | null;
  inStock: boolean;
}

export function PurchasePanel({
  productId,
  basePrice,
  baseMrp,
  minQty,
  maxQty,
  variants,
  inStock,
  isB2B,
  wishlisted,
}: {
  productId: string;
  basePrice: number;
  baseMrp: number;
  minQty: number;
  maxQty: number | null;
  variants: Variant[];
  inStock: boolean;
  isB2B: boolean;
  wishlisted: boolean;
}) {
  const [variantId, setVariantId] = React.useState<string | null>(null);
  const [qty, setQty] = React.useState(minQty);

  const variant = variants.find((v) => v.id === variantId) ?? null;
  const price = variant
    ? (isB2B ? variant.wholesalePrice ?? variant.sellingPrice : variant.sellingPrice) ?? basePrice
    : basePrice;
  const available = variant ? variant.inStock : inStock;

  const clamp = (n: number) => {
    let v = Math.max(n, minQty);
    if (maxQty) v = Math.min(v, maxQty);
    return Math.min(v, 99999);
  };

  return (
    <div className="space-y-5">
      {variants.length > 0 && (
        <div>
          <p className="text-sm font-bold text-navy-900">Options</p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            <button
              onClick={() => setVariantId(null)}
              className={cn(
                "rounded-xl border px-4 py-2 text-sm font-semibold transition-all duration-200",
                variantId === null
                  ? "gradient-border text-brand-800 shadow-soft"
                  : "border-slate-200 text-slate-600 hover:border-brand-300"
              )}
            >
              Standard
            </button>
            {variants.map((v) => (
              <button
                key={v.id}
                onClick={() => setVariantId(v.id)}
                disabled={!v.inStock}
                className={cn(
                  "rounded-xl border px-4 py-2 text-sm font-semibold transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-40",
                  variantId === v.id
                    ? "gradient-border text-brand-800 shadow-soft"
                    : "border-slate-200 text-slate-600 hover:border-brand-300"
                )}
              >
                {v.name}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-4">
        <div>
          <p className="text-sm font-bold text-navy-900">Quantity</p>
          <div className="mt-2.5 flex items-center rounded-xl border border-slate-200 shadow-xs">
            <button
              onClick={() => setQty((q) => clamp(q - 1))}
              disabled={qty <= minQty}
              aria-label="Decrease quantity"
              className="flex size-11 items-center justify-center rounded-l-xl text-slate-500 transition-colors hover:bg-slate-50 hover:text-brand-700 disabled:opacity-30"
            >
              <Minus className="size-4" />
            </button>
            <input
              type="number"
              value={qty}
              min={minQty}
              onChange={(e) => setQty(clamp(Number(e.target.value) || minQty))}
              className="h-11 w-16 border-x border-slate-200 text-center text-sm font-bold text-navy-900 outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
              aria-label="Quantity"
            />
            <button
              onClick={() => setQty((q) => clamp(q + 1))}
              aria-label="Increase quantity"
              className="flex size-11 items-center justify-center rounded-r-xl text-slate-500 transition-colors hover:bg-slate-50 hover:text-brand-700"
            >
              <Plus className="size-4" />
            </button>
          </div>
          {minQty > 1 && (
            <p className="mt-1.5 text-xs text-slate-400">Minimum order: {minQty} units</p>
          )}
        </div>

        <div className="ml-auto text-right">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">Line total</p>
          <p
            key={price * qty}
            className="animate-scale-in text-2xl font-extrabold tracking-tight text-navy-900"
          >
            {formatINR(price * qty)}
          </p>
        </div>
      </div>

      <div className="flex gap-3">
        <AddToCartButton
          productId={productId}
          variantId={variantId}
          quantity={qty}
          disabled={!available}
          size="lg"
          className="flex-1"
        />
        <WishlistButton
          productId={productId}
          initial={wishlisted}
          className="size-12 border border-slate-200 bg-white shadow-xs"
        />
      </div>
    </div>
  );
}
