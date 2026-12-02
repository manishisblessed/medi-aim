import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  Building2,
  FileCheck2,
  Percent,
  Quote,
  Star,
  Wallet,
} from "lucide-react";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import {
  getActiveCategories,
  getProductsByFlag,
  getActiveBrands,
  getWishlistProductIds,
} from "@/lib/catalog";
import { ProductCard } from "@/components/storefront/product-card";
import { Hero } from "@/components/storefront/hero";
import { CategoryIcon } from "@/components/storefront/category-icon";
import { Reveal, Stagger, StaggerItem } from "@/components/motion";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getCurrentUser();
  const [categories, bestsellers, newArrivals, featured, brands, testimonials, wishlistIds] =
    await Promise.all([
      getActiveCategories(),
      getProductsByFlag("isBestseller", 8),
      getProductsByFlag("isNewArrival", 8),
      getProductsByFlag("isFeatured", 4),
      getActiveBrands(),
      db.testimonial.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" }, take: 6 }),
      getWishlistProductIds(user?.id),
    ]);

  const isB2B = user?.role === "B2B_CUSTOMER" && user.businessProfile?.status === "APPROVED";

  return (
    <>
      <Hero />

      {/* ── Categories ─────────────────────────────────────── */}
      {categories.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-16">
          <SectionHeading
            eyebrow="Browse the range"
            title="Shop by Category"
            action={{ label: "All products", href: "/shop" }}
          />
          <Stagger className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {categories.map((c) => (
              <StaggerItem key={c.id}>
                <Link
                  href={`/categories/${c.slug}`}
                  className="card-lift group flex h-full flex-col items-center rounded-2xl border border-slate-100 bg-white p-6 text-center shadow-soft"
                >
                  <span className="flex size-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-50 to-teal-50 transition-all duration-500 group-hover:from-brand-600 group-hover:to-accent-500 group-hover:shadow-glow">
                    <CategoryIcon
                      name={c.icon}
                      className="size-6 text-brand-700 transition-colors duration-500 group-hover:text-white"
                    />
                  </span>
                  <h3 className="mt-4 text-sm font-bold text-navy-900 transition-colors group-hover:text-brand-700">
                    {c.name}
                  </h3>
                  <p className="mt-1 text-xs text-slate-400">{c._count.products} products</p>
                </Link>
              </StaggerItem>
            ))}
          </Stagger>
        </section>
      )}

      {/* ── Feature highlights ─────────────────────────────── */}
      <section className="bg-section-soft">
        <div className="mx-auto grid max-w-7xl gap-5 px-4 py-14 md:grid-cols-3">
          {[
            {
              icon: Percent,
              title: "Wholesale Pricing",
              text: "Approved B2B buyers unlock wholesale and negotiated price lists on every order.",
              gradient: "from-brand-600 to-brand-400",
            },
            {
              icon: FileCheck2,
              title: "GST-Compliant Invoices",
              text: "Every order ships with a GST invoice — input credit ready for your business.",
              gradient: "from-accent-600 to-accent-400",
            },
            {
              icon: Wallet,
              title: "Flexible Payments",
              text: "UPI, cards, net banking and wallets via secure gateway. COD available on eligible orders.",
              gradient: "from-brand-800 to-brand-500",
            },
          ].map((f, i) => (
            <Reveal key={f.title} delay={i * 0.12}>
              <div className="card-lift gradient-border group h-full rounded-2xl p-6">
                <span
                  className={`flex size-12 items-center justify-center rounded-xl bg-gradient-to-br ${f.gradient} text-white shadow-soft transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3`}
                >
                  <f.icon className="size-5" />
                </span>
                <h3 className="mt-4 text-base font-bold text-navy-900">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-500">{f.text}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ── Bestsellers ────────────────────────────────────── */}
      {bestsellers.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-16">
          <SectionHeading
            eyebrow="Most trusted"
            title="Best-Selling Products"
            action={{ label: "View all", href: "/shop?sort=popular" }}
          />
          <Stagger className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            {bestsellers.map((p) => (
              <StaggerItem key={p.id}>
                <ProductCard product={p} isB2B={isB2B} wishlisted={wishlistIds.has(p.id)} />
              </StaggerItem>
            ))}
          </Stagger>
        </section>
      )}

      {/* ── B2B CTA band ───────────────────────────────────── */}
      <section className="mx-auto max-w-7xl px-4 py-6">
        <Reveal>
          <div className="bg-hero-mesh shine relative overflow-hidden rounded-3xl px-8 py-12 lg:px-14 lg:py-16">
            {/* orbs clipped in their own layer so they don't give this box hidden scroll room */}
            <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
              <div className="absolute -right-20 -top-20 size-72 animate-float rounded-full bg-accent-500/20 blur-3xl" />
              <div className="absolute -bottom-24 left-1/4 size-72 animate-float-slow rounded-full bg-brand-500/25 blur-3xl" />
            </div>
            <div className="relative flex flex-col items-start gap-8 lg:flex-row lg:items-center lg:justify-between">
              <div className="max-w-xl">
                <span className="glass-dark inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-accent-400">
                  <Building2 className="size-3.5" /> For institutions
                </span>
                <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-white lg:text-4xl">
                  Hospital, clinic or pharmacy?{" "}
                  <span className="text-gradient-animated">Buy at wholesale.</span>
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-slate-300 lg:text-base">
                  Register your business with GSTIN, get verified, and unlock wholesale pricing,
                  bulk quantity discounts, negotiated rates and request-for-quotation — with GST
                  invoices and a dedicated business dashboard.
                </p>
              </div>
              <Link
                href="/b2b"
                className="btn-gradient group inline-flex h-13 shrink-0 items-center gap-2 rounded-2xl px-8 text-base font-bold text-white shadow-glow"
              >
                Open a Business Account
                <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-1" />
              </Link>
            </div>
          </div>
        </Reveal>
      </section>

      {/* ── New arrivals ───────────────────────────────────── */}
      {newArrivals.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-16">
          <SectionHeading
            eyebrow="Just landed"
            title="New Arrivals"
            action={{ label: "View all", href: "/shop" }}
          />
          <Stagger className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            {newArrivals.map((p) => (
              <StaggerItem key={p.id}>
                <ProductCard product={p} isB2B={isB2B} wishlisted={wishlistIds.has(p.id)} />
              </StaggerItem>
            ))}
          </Stagger>
        </section>
      )}

      {/* ── Featured / recommended ─────────────────────────── */}
      {featured.length > 0 && (
        <section className="bg-section-soft">
          <div className="mx-auto max-w-7xl px-4 py-16">
            <SectionHeading eyebrow="Curated for you" title="Recommended Equipment" />
            <Stagger className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
              {featured.map((p) => (
                <StaggerItem key={p.id}>
                  <ProductCard product={p} isB2B={isB2B} wishlisted={wishlistIds.has(p.id)} />
                </StaggerItem>
              ))}
            </Stagger>
          </div>
        </section>
      )}

      {/* ── Brands marquee ─────────────────────────────────── */}
      {brands.length > 0 && (
        <section className="mx-auto max-w-7xl overflow-hidden px-4 py-16">
          <SectionHeading eyebrow="Featured brands" title="Brands You Can Rely On" />
          {/* The strip uses overflow-clip, which can't be scrolled, so focusing an off-screen logo
              can't shift it; the section's overflow-hidden is just a fallback for older browsers.
              With a logo keyboard-focused, the strip stops at its start and becomes scrollable so
              the browser can show that logo. The second copy exists only for the seamless loop:
              no tab stops, hidden from screen readers. */}
          <div className="relative mt-8 overflow-clip has-focus-visible:overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_10%,black_90%,transparent)]">
            <div className="flex w-max animate-marquee gap-4 hover:[animation-play-state:paused] has-focus-visible:animate-none">
              {[...brands, ...brands].map((b, i) => (
                <Link
                  key={`${b.id}-${i}`}
                  href={`/shop?brand=${b.slug}`}
                  aria-hidden={i >= brands.length || undefined}
                  tabIndex={i >= brands.length ? -1 : undefined}
                  className="card-lift flex h-20 w-44 shrink-0 items-center justify-center rounded-2xl border border-slate-100 bg-white px-6 shadow-soft"
                >
                  {b.logoUrl ? (
                    <Image
                      src={b.logoUrl}
                      alt={b.name}
                      width={120}
                      height={48}
                      className="max-h-12 w-auto object-contain"
                    />
                  ) : (
                    <span className="text-center text-sm font-bold text-navy-800">{b.name}</span>
                  )}
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ── Testimonials ───────────────────────────────────── */}
      {testimonials.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pb-16">
          <SectionHeading eyebrow="What buyers say" title="Trusted by Professionals" />
          <Stagger className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {testimonials.map((t) => (
              <StaggerItem key={t.id}>
                <figure className="card-lift relative h-full rounded-2xl border border-slate-100 bg-white p-6 shadow-soft">
                  <Quote className="absolute right-5 top-5 size-8 text-brand-100" />
                  <div className="flex gap-0.5">
                    {Array.from({ length: t.rating }).map((_, i) => (
                      <Star key={i} className="size-4 fill-amber-400 text-amber-400" />
                    ))}
                  </div>
                  <blockquote className="mt-4 text-sm leading-relaxed text-slate-600">
                    “{t.content}”
                  </blockquote>
                  <figcaption className="mt-5 flex items-center gap-3">
                    <span className="flex size-10 items-center justify-center rounded-full bg-gradient-to-br from-brand-600 to-accent-500 text-sm font-bold text-white">
                      {t.name.charAt(0)}
                    </span>
                    <div>
                      <p className="text-sm font-bold text-navy-900">{t.name}</p>
                      {t.title && <p className="text-xs text-slate-400">{t.title}</p>}
                    </div>
                  </figcaption>
                </figure>
              </StaggerItem>
            ))}
          </Stagger>
        </section>
      )}
    </>
  );
}

function SectionHeading({
  eyebrow,
  title,
  action,
}: {
  eyebrow: string;
  title: string;
  action?: { label: string; href: string };
}) {
  return (
    <Reveal>
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-600">{eyebrow}</p>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-navy-900 sm:text-3xl">
            {title}
          </h2>
          <span className="mt-3 block h-1 w-16 rounded-full bg-gradient-to-r from-brand-600 to-accent-400" />
        </div>
        {action && (
          <Link
            href={action.href}
            className="link-underline group hidden items-center gap-1.5 text-sm font-bold text-brand-700 sm:inline-flex"
          >
            {action.label}
            <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-1" />
          </Link>
        )}
      </div>
    </Reveal>
  );
}
