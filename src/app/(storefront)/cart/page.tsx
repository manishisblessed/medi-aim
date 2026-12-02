import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { ShoppingCart, ArrowRight, ShieldCheck, AlertTriangle, ImageOff } from "lucide-react";
import { computeCartTotals, FREE_SHIPPING_ABOVE } from "@/lib/cart";
import { formatINR } from "@/lib/utils";
import { CartQtyStepper, RemoveCartItem, CouponForm } from "@/components/storefront/cart-controls";
import { EmptyState } from "@/components/ui/empty-state";
import { Reveal } from "@/components/motion";

export const metadata: Metadata = { title: "Shopping Cart" };
export const dynamic = "force-dynamic";

export default async function CartPage() {
  const totals = await computeCartTotals();

  if (totals.lines.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <EmptyState
          icon={ShoppingCart}
          title="Your cart is empty"
          description="Browse our catalogue of surgical instruments, equipment and consumables to get started."
          actionLabel="Shop products"
          actionHref="/shop"
        />
      </div>
    );
  }

  const freeShipRemaining = FREE_SHIPPING_ABOVE - (totals.subtotalExTax + totals.tax - totals.discount);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <Reveal>
        <h1 className="text-3xl font-extrabold tracking-tight text-navy-900">Shopping Cart</h1>
        <p className="mt-1.5 text-sm text-slate-500">{totals.itemCount} items in your cart</p>
        <span className="mt-3 block h-1 w-16 rounded-full bg-gradient-to-r from-brand-600 to-accent-400" />
      </Reveal>

      {totals.issues.length > 0 && (
        <div className="mt-6 animate-fade-in rounded-2xl border border-amber-200 bg-amber-50 p-4">
          {totals.issues.map((issue, i) => (
            <p key={i} className="flex items-center gap-2 text-sm font-medium text-amber-800">
              <AlertTriangle className="size-4 shrink-0" /> {issue}
            </p>
          ))}
        </div>
      )}

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_380px]">
        {/* Lines */}
        <div className="space-y-4">
          {totals.lines.map((line) => (
            <div
              key={line.itemId}
              className="card-lift flex gap-4 rounded-2xl border border-slate-100 bg-white p-4 shadow-soft"
            >
              <Link
                href={`/products/${line.slug}`}
                className="relative size-24 shrink-0 overflow-hidden rounded-xl bg-gradient-to-br from-slate-50 to-brand-50/40 sm:size-28"
              >
                {line.imageUrl ? (
                  <Image
                    src={line.imageUrl}
                    alt={line.name}
                    fill
                    sizes="112px"
                    className="object-contain p-2"
                  />
                ) : (
                  <span className="flex h-full items-center justify-center">
                    <ImageOff className="size-8 text-slate-200" />
                  </span>
                )}
              </Link>

              <div className="flex flex-1 flex-col">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Link
                      href={`/products/${line.slug}`}
                      className="line-clamp-2 text-sm font-bold text-navy-900 transition-colors hover:text-brand-700"
                    >
                      {line.name}
                    </Link>
                    {line.variantName && (
                      <p className="mt-0.5 text-xs text-slate-400">{line.variantName}</p>
                    )}
                    <p className="mt-0.5 text-xs text-slate-400">
                      SKU: {line.sku}
                      {line.priceSource !== "retail" && (
                        <span className="ml-2 font-bold text-brand-600">
                          {line.priceSource === "negotiated"
                            ? "Negotiated price"
                            : line.priceSource === "qty_tier"
                              ? "Bulk discount applied"
                              : "Wholesale price"}
                        </span>
                      )}
                    </p>
                  </div>
                  <RemoveCartItem itemId={line.itemId} />
                </div>

                {!line.inStock && (
                  <p className="mt-1 text-xs font-bold text-red-500">
                    Only {line.availableQty} available — reduce quantity
                  </p>
                )}

                <div className="mt-auto flex flex-wrap items-end justify-between gap-3 pt-3">
                  <CartQtyStepper
                    itemId={line.itemId}
                    quantity={line.quantity}
                    minQty={line.minQty}
                    max={line.availableQty}
                  />
                  <div className="text-right">
                    <p className="text-base font-extrabold text-navy-900">
                      {formatINR(line.lineTotal)}
                    </p>
                    <p className="text-xs text-slate-400">
                      {formatINR(line.unitPrice)} / unit · incl. {line.gstRate}% GST
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Summary */}
        <aside>
          <div className="sticky top-36 space-y-4">
            {freeShipRemaining > 0 && (
              <div className="overflow-hidden rounded-2xl border border-brand-100 bg-gradient-to-r from-brand-50 to-teal-50 p-4">
                <p className="text-xs font-bold text-brand-800">
                  Add {formatINR(freeShipRemaining)} more for FREE shipping 🎉
                </p>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-white">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-brand-600 to-accent-400 transition-all duration-700"
                    style={{
                      width: `${Math.min(((totals.subtotalExTax + totals.tax - totals.discount) / FREE_SHIPPING_ABOVE) * 100, 100)}%`,
                    }}
                  />
                </div>
              </div>
            )}

            <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-soft">
              <h2 className="text-lg font-extrabold text-navy-900">Order Summary</h2>
              <dl className="mt-4 space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <dt className="text-slate-500">Subtotal (ex. GST)</dt>
                  <dd className="font-semibold text-navy-900">{formatINR(totals.subtotalExTax)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">GST</dt>
                  <dd className="font-semibold text-navy-900">{formatINR(totals.tax)}</dd>
                </div>
                {totals.discount > 0 && (
                  <div className="flex justify-between text-emerald-600">
                    <dt>Discount ({totals.couponCode})</dt>
                    <dd className="font-bold">−{formatINR(totals.discount)}</dd>
                  </div>
                )}
                <div className="flex justify-between">
                  <dt className="text-slate-500">Shipping</dt>
                  <dd className="font-semibold text-navy-900">
                    {totals.shipping === 0 ? (
                      <span className="font-bold text-emerald-600">FREE</span>
                    ) : (
                      formatINR(totals.shipping)
                    )}
                  </dd>
                </div>
                <div className="flex justify-between border-t border-dashed border-slate-200 pt-3 text-base">
                  <dt className="font-extrabold text-navy-900">Total</dt>
                  <dd className="font-extrabold text-navy-900">{formatINR(totals.total)}</dd>
                </div>
              </dl>

              <div className="mt-5">
                <CouponForm appliedCode={totals.couponCode} />
              </div>

              <Link
                href="/checkout"
                className="btn-gradient shine group mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-xl text-sm font-bold text-white shadow-soft"
              >
                Proceed to Checkout
                <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-1" />
              </Link>

              <p className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
                <ShieldCheck className="size-3.5 text-emerald-500" />
                Secure checkout · GST invoice included
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
