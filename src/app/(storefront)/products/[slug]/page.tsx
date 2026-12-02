import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  BadgeCheck,
  FileCheck2,
  PackageCheck,
  PackageX,
  ShieldCheck,
  Star,
  Truck,
} from "lucide-react";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { getPriceContext } from "@/lib/cart";
import { resolvePrice } from "@/lib/pricing";
import { formatINR, discountPercent, formatDate } from "@/lib/utils";
import { productCardInclude, toCardData, getWishlistProductIds } from "@/lib/catalog";
import { ProductGallery } from "@/components/storefront/product-gallery";
import { PurchasePanel } from "@/components/storefront/purchase-panel";
import { PincodeCheck } from "@/components/storefront/pincode-check";
import { ReviewForm } from "@/components/storefront/review-form";
import { ProductCard } from "@/components/storefront/product-card";
import { Badge } from "@/components/ui/badge";
import { Reveal, Stagger, StaggerItem } from "@/components/motion";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await db.product.findUnique({
    where: { slug },
    select: { name: true, shortDescription: true },
  });
  return {
    title: product?.name ?? "Product",
    description: product?.shortDescription ?? undefined,
  };
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const user = await getCurrentUser();

  const product = await db.product.findUnique({
    where: { slug },
    include: {
      images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }] },
      brand: true,
      category: { select: { name: true, slug: true } },
      variants: { where: { isActive: true }, orderBy: { sortOrder: "asc" }, include: { inventory: true } },
      inventory: true,
      qtyDiscounts: { orderBy: { minQty: "asc" } },
      attributes: true,
      reviews: {
        where: { isApproved: true },
        orderBy: { createdAt: "desc" },
        take: 10,
        include: { user: { select: { name: true } } },
      },
    },
  });

  if (!product || product.status === "DRAFT") notFound();

  const ctx = await getPriceContext();
  const resolved = resolvePrice(product, ctx, 1);
  const off = discountPercent(product.mrp, resolved.unitPrice);
  const totalStock = product.inventory
    .filter((i) => !i.variantId)
    .reduce((n, i) => n + Math.max(i.quantity - i.reserved, 0), 0);
  const anyVariantStock = product.variants.some((v) =>
    v.inventory.some((i) => i.quantity - i.reserved > 0)
  );
  const inStock = totalStock > 0 || anyVariantStock;
  const purchasable = product.status === "ACTIVE" && !product.requiresRx;
  const wishlistIds = await getWishlistProductIds(user?.id);

  const related = await db.product.findMany({
    where: { categoryId: product.categoryId, status: "ACTIVE", id: { not: product.id } },
    include: productCardInclude,
    take: 4,
    orderBy: { soldCount: "desc" },
  });

  const specs = Array.isArray(product.specifications)
    ? (product.specifications as { label: string; value: string }[])
    : [];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      {/* Breadcrumb */}
      <nav className="animate-fade-in text-xs text-slate-400">
        <Link href="/" className="hover:text-brand-700">Home</Link>
        <span className="mx-1.5">/</span>
        <Link href={`/categories/${product.category.slug}`} className="hover:text-brand-700">
          {product.category.name}
        </Link>
        <span className="mx-1.5">/</span>
        <span className="font-medium text-slate-600">{product.name}</span>
      </nav>

      <div className="mt-6 grid gap-10 lg:grid-cols-2">
        {/* Gallery */}
        <Reveal y={16}>
          <ProductGallery
            images={product.images.map((i) => ({ url: i.url, alt: i.alt }))}
            name={product.name}
          />
        </Reveal>

        {/* Info */}
        <Reveal y={16} delay={0.1}>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              {product.brand && (
                <Link
                  href={`/shop?brand=${product.brand.slug}`}
                  className="text-xs font-bold uppercase tracking-wider text-brand-600 hover:underline"
                >
                  {product.brand.name}
                </Link>
              )}
              {product.isBestseller && <Badge variant="warning">Bestseller</Badge>}
              {product.isNewArrival && <Badge variant="teal">New Arrival</Badge>}
              {ctx.isB2B && resolved.source !== "retail" && (
                <Badge variant="gradient">
                  {resolved.source === "negotiated" ? "Your negotiated price" : "Wholesale price"}
                </Badge>
              )}
            </div>

            <h1 className="mt-2 text-2xl font-extrabold leading-tight tracking-tight text-navy-900 lg:text-3xl">
              {product.name}
            </h1>

            <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
              <span className="text-slate-400">SKU: <b className="text-slate-600">{product.sku}</b></span>
              {product.reviewCount > 0 && (
                <span className="inline-flex items-center gap-1 text-slate-500">
                  <Star className="size-4 fill-amber-400 text-amber-400" />
                  <b className="text-navy-900">{product.avgRating.toFixed(1)}</b>
                  ({product.reviewCount} reviews)
                </span>
              )}
              {inStock ? (
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-600">
                  <PackageCheck className="size-4" /> In stock
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 font-semibold text-red-500">
                  <PackageX className="size-4" /> Out of stock
                </span>
              )}
            </div>

            {product.shortDescription && (
              <p className="mt-4 text-sm leading-relaxed text-slate-600">{product.shortDescription}</p>
            )}

            {/* Price */}
            <div className="mt-5 rounded-2xl bg-section-soft p-5">
              <div className="flex flex-wrap items-baseline gap-3">
                <span className="text-3xl font-extrabold tracking-tight text-navy-900">
                  {formatINR(resolved.unitPrice)}
                </span>
                {off > 0 && (
                  <>
                    <span className="text-base text-slate-400 line-through">
                      {formatINR(product.mrp)}
                    </span>
                    <Badge variant="gradient">{off}% OFF</Badge>
                  </>
                )}
              </div>
              <p className="mt-1.5 text-xs text-slate-500">
                Inclusive of {product.gstRate}% GST
                {product.hsnCode ? ` · HSN ${product.hsnCode}` : ""} · GST invoice provided
              </p>

              {/* Qty tier table */}
              {product.qtyDiscounts.length > 0 && (
                <div className="mt-4 overflow-hidden rounded-xl border border-brand-100">
                  <table className="w-full text-xs">
                    <thead className="bg-brand-50 text-brand-900">
                      <tr>
                        <th className="px-3 py-2 text-left font-bold">Buy at least</th>
                        <th className="px-3 py-2 text-left font-bold">Discount</th>
                        <th className="px-3 py-2 text-left font-bold">Unit price</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-brand-50 bg-white">
                      {product.qtyDiscounts.map((t) => {
                        const base = ctx.isB2B
                          ? product.wholesalePrice ?? product.sellingPrice
                          : product.sellingPrice;
                        return (
                          <tr key={t.id} className="transition-colors hover:bg-brand-50/40">
                            <td className="px-3 py-2 font-semibold text-navy-800">{t.minQty}+ units</td>
                            <td className="px-3 py-2 text-emerald-600">{t.percent}% off</td>
                            <td className="px-3 py-2 font-bold text-navy-900">
                              {formatINR(Math.round(base * (1 - t.percent / 100)))}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Purchase controls */}
            <div className="mt-6">
              {product.requiresRx || product.complianceClass === "SCHEDULE_DRUG" ? (
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
                  <p className="flex items-center gap-2 text-sm font-bold text-amber-800">
                    <ShieldCheck className="size-5" /> Prescription / licensing required
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-amber-700">
                    This product is regulated and cannot be ordered online yet.{" "}
                    <Link href="/contact" className="font-bold underline">Contact our team</Link> for
                    assisted, compliant procurement.
                  </p>
                </div>
              ) : product.status !== "ACTIVE" ? (
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-sm font-semibold text-slate-500">
                  This product is currently unavailable.
                </div>
              ) : (
                <PurchasePanel
                  productId={product.id}
                  basePrice={resolved.unitPrice}
                  baseMrp={product.mrp}
                  minQty={resolved.minQty}
                  maxQty={product.maxOrderQty}
                  inStock={totalStock > 0}
                  isB2B={ctx.isB2B}
                  wishlisted={wishlistIds.has(product.id)}
                  variants={product.variants.map((v) => ({
                    id: v.id,
                    name: v.name,
                    sellingPrice: v.sellingPrice,
                    wholesalePrice: v.wholesalePrice,
                    mrp: v.mrp,
                    inStock: v.inventory.some((i) => i.quantity - i.reserved > 0),
                  }))}
                />
              )}
            </div>

            {/* Pincode + trust */}
            <div className="mt-6 space-y-4">
              {purchasable && <PincodeCheck />}
              <div className="grid grid-cols-3 gap-3 text-center">
                {[
                  { icon: Truck, label: "Pan-India delivery" },
                  { icon: FileCheck2, label: "GST invoice" },
                  { icon: BadgeCheck, label: "Quality assured" },
                ].map((t) => (
                  <div
                    key={t.label}
                    className="group rounded-xl border border-slate-100 bg-white p-3 transition-all duration-300 hover:border-brand-200 hover:shadow-soft"
                  >
                    <t.icon className="mx-auto size-5 text-brand-600 transition-transform duration-300 group-hover:scale-110" />
                    <p className="mt-1.5 text-[11px] font-semibold text-slate-500">{t.label}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Reveal>
      </div>

      {/* Description & specs */}
      <Reveal className="mt-14">
        <div className="grid gap-8 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <h2 className="text-xl font-extrabold tracking-tight text-navy-900">Description</h2>
            <span className="mt-2 block h-1 w-12 rounded-full bg-gradient-to-r from-brand-600 to-accent-400" />
            <div className="prose-sm mt-4 whitespace-pre-line leading-relaxed text-slate-600">
              {product.description}
            </div>
            {product.manufacturer && (
              <p className="mt-4 text-sm text-slate-500">
                <b className="text-navy-800">Manufacturer:</b> {product.manufacturer} ·{" "}
                <b className="text-navy-800">Country of origin:</b> {product.countryOfOrigin}
              </p>
            )}
            {product.warrantyInfo && (
              <p className="mt-2 text-sm text-slate-500">
                <b className="text-navy-800">Warranty:</b> {product.warrantyInfo}
              </p>
            )}
          </div>

          {(specs.length > 0 || product.attributes.length > 0) && (
            <div>
              <h2 className="text-xl font-extrabold tracking-tight text-navy-900">Specifications</h2>
              <span className="mt-2 block h-1 w-12 rounded-full bg-gradient-to-r from-brand-600 to-accent-400" />
              <dl className="mt-4 overflow-hidden rounded-2xl border border-slate-100">
                {[...specs, ...product.attributes.map((a) => ({ label: a.name, value: a.value }))].map(
                  (s, i) => (
                    <div
                      key={`${s.label}-${i}`}
                      className="flex justify-between gap-4 px-4 py-2.5 text-sm odd:bg-slate-50/70"
                    >
                      <dt className="font-semibold text-slate-500">{s.label}</dt>
                      <dd className="text-right font-semibold text-navy-900">{s.value}</dd>
                    </div>
                  )
                )}
              </dl>
            </div>
          )}
        </div>
      </Reveal>

      {/* Reviews */}
      <Reveal className="mt-14">
        <h2 className="text-xl font-extrabold tracking-tight text-navy-900">
          Customer Reviews {product.reviewCount > 0 && `(${product.reviewCount})`}
        </h2>
        <span className="mt-2 block h-1 w-12 rounded-full bg-gradient-to-r from-brand-600 to-accent-400" />
        <div className="mt-6 grid gap-8 lg:grid-cols-2">
          <div className="space-y-4">
            {product.reviews.length === 0 ? (
              <p className="rounded-xl bg-slate-50 px-4 py-6 text-center text-sm text-slate-400">
                No reviews yet — be the first to review this product.
              </p>
            ) : (
              product.reviews.map((r) => (
                <article key={r.id} className="rounded-2xl border border-slate-100 bg-white p-5 shadow-soft">
                  <div className="flex items-center justify-between">
                    <div className="flex gap-0.5">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className={`size-4 ${i < r.rating ? "fill-amber-400 text-amber-400" : "text-slate-200"}`}
                        />
                      ))}
                    </div>
                    <span className="text-xs text-slate-400">{formatDate(r.createdAt)}</span>
                  </div>
                  {r.title && <p className="mt-2.5 text-sm font-bold text-navy-900">{r.title}</p>}
                  {r.comment && <p className="mt-1 text-sm leading-relaxed text-slate-600">{r.comment}</p>}
                  <p className="mt-3 flex items-center gap-2 text-xs font-semibold text-slate-500">
                    {r.user.name}
                    {r.isVerifiedPurchase && (
                      <span className="inline-flex items-center gap-1 text-emerald-600">
                        <BadgeCheck className="size-3.5" /> Verified purchase
                      </span>
                    )}
                  </p>
                </article>
              ))
            )}
          </div>
          <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-soft">
            <h3 className="text-base font-bold text-navy-900">Write a review</h3>
            <div className="mt-4">
              <ReviewForm productId={product.id} loggedIn={!!user} />
            </div>
          </div>
        </div>
      </Reveal>

      {/* Related */}
      {related.length > 0 && (
        <section className="mt-16">
          <Reveal>
            <h2 className="text-xl font-extrabold tracking-tight text-navy-900">Related Products</h2>
            <span className="mt-2 block h-1 w-12 rounded-full bg-gradient-to-r from-brand-600 to-accent-400" />
          </Reveal>
          <Stagger className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {related.map((p) => {
              const card = toCardData(p);
              return (
                <StaggerItem key={p.id}>
                  <ProductCard product={card} isB2B={ctx.isB2B} wishlisted={wishlistIds.has(p.id)} />
                </StaggerItem>
              );
            })}
          </Stagger>
        </section>
      )}
    </div>
  );
}
