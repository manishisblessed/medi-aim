import Link from "next/link";
import { ChevronLeft, ChevronRight, PackageSearch, SlidersHorizontal, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { queryProducts, getActiveCategories, getActiveBrands, getWishlistProductIds, type ShopFilters } from "@/lib/catalog";
import { getCurrentUser } from "@/lib/auth/session";
import { ProductCard } from "./product-card";
import { SortSelect } from "./sort-select";
import { EmptyState } from "@/components/ui/empty-state";
import { Stagger, StaggerItem } from "@/components/motion";

/** Build an href preserving existing filters while changing some. */
function buildHref(base: string, current: Record<string, string | undefined>, patch: Record<string, string | undefined>) {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...current, ...patch })) {
    if (v) params.set(k, v);
  }
  const qs = params.toString();
  return qs ? `${base}?${qs}` : base;
}

export async function ShopView({
  basePath,
  filters,
  heading,
  subheading,
  lockedCategory,
}: {
  basePath: string;
  filters: ShopFilters;
  heading: string;
  subheading?: string;
  lockedCategory?: string;
}) {
  const user = await getCurrentUser();
  const [result, categories, brands, wishlistIds] = await Promise.all([
    queryProducts(filters),
    getActiveCategories(),
    getActiveBrands(),
    getWishlistProductIds(user?.id),
  ]);
  const isB2B = user?.role === "B2B_CUSTOMER" && user.businessProfile?.status === "APPROVED";

  const currentParams: Record<string, string | undefined> = {
    q: filters.q,
    category: lockedCategory ? undefined : filters.category,
    brand: filters.brand,
    sort: filters.sort,
    inStock: filters.inStock ? "1" : undefined,
  };

  const activeFilterCount = [filters.brand, filters.inStock, !lockedCategory && filters.category]
    .filter(Boolean).length;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      {/* Heading */}
      <div className="animate-fade-up">
        <nav className="text-xs text-slate-400">
          <Link href="/" className="hover:text-brand-700">Home</Link>
          <span className="mx-1.5">/</span>
          <span className="font-medium text-slate-600">{heading}</span>
        </nav>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-navy-900">{heading}</h1>
            {subheading && <p className="mt-1.5 max-w-2xl text-sm text-slate-500">{subheading}</p>}
            <span className="mt-3 block h-1 w-16 rounded-full bg-gradient-to-r from-brand-600 to-accent-400" />
          </div>
          <div className="flex items-center gap-3">
            <p className="text-sm text-slate-500">
              <b className="text-navy-900">{result.total}</b> products
            </p>
            <SortSelect current={filters.sort} />
          </div>
        </div>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[240px_1fr]">
        {/* Sidebar filters */}
        <aside className="hidden lg:block">
          <div className="sticky top-36 space-y-7 rounded-2xl border border-slate-100 bg-white p-5 shadow-soft">
            <div className="flex items-center justify-between">
              <p className="flex items-center gap-2 text-sm font-bold text-navy-900">
                <SlidersHorizontal className="size-4 text-brand-600" /> Filters
              </p>
              {activeFilterCount > 0 && (
                <Link
                  href={buildHref(basePath, { q: filters.q, sort: filters.sort }, {})}
                  className="flex items-center gap-1 text-xs font-semibold text-red-500 hover:underline"
                >
                  <X className="size-3" /> Clear ({activeFilterCount})
                </Link>
              )}
            </div>

            {!lockedCategory && (
              <FilterGroup title="Category">
                {categories.map((c) => (
                  <FilterLink
                    key={c.id}
                    href={buildHref(basePath, currentParams, {
                      category: filters.category === c.slug ? undefined : c.slug,
                    })}
                    active={filters.category === c.slug}
                    label={c.name}
                    count={c._count.products}
                  />
                ))}
              </FilterGroup>
            )}

            {brands.length > 0 && (
              <FilterGroup title="Brand">
                {brands.slice(0, 10).map((b) => (
                  <FilterLink
                    key={b.id}
                    href={buildHref(basePath, currentParams, {
                      brand: filters.brand === b.slug ? undefined : b.slug,
                    })}
                    active={filters.brand === b.slug}
                    label={b.name}
                  />
                ))}
              </FilterGroup>
            )}

            <FilterGroup title="Availability">
              <FilterLink
                href={buildHref(basePath, currentParams, {
                  inStock: filters.inStock ? undefined : "1",
                })}
                active={!!filters.inStock}
                label="In stock only"
              />
            </FilterGroup>
          </div>
        </aside>

        {/* Grid */}
        <div>
          {result.products.length === 0 ? (
            <EmptyState
              icon={PackageSearch}
              title="No products found"
              description="Try adjusting your filters or search with different keywords."
              actionLabel="Browse all products"
              actionHref="/shop"
            />
          ) : (
            <>
              <Stagger className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
                {result.products.map((p, i) => (
                  <StaggerItem key={p.id}>
                    <ProductCard
                      product={p}
                      isB2B={isB2B}
                      wishlisted={wishlistIds.has(p.id)}
                      priority={i < 4}
                    />
                  </StaggerItem>
                ))}
              </Stagger>

              {/* Pagination */}
              {result.totalPages > 1 && (
                <nav className="mt-10 flex items-center justify-center gap-2" aria-label="Pagination">
                  <PageLink
                    href={buildHref(basePath, currentParams, { page: String(result.page - 1) })}
                    disabled={result.page <= 1}
                  >
                    <ChevronLeft className="size-4" />
                  </PageLink>
                  {Array.from({ length: result.totalPages }).slice(0, 7).map((_, i) => {
                    const n = i + 1;
                    return (
                      <PageLink
                        key={n}
                        href={buildHref(basePath, currentParams, { page: n === 1 ? undefined : String(n) })}
                        active={n === result.page}
                      >
                        {n}
                      </PageLink>
                    );
                  })}
                  {result.totalPages > 7 && <span className="px-1 text-slate-400">…</span>}
                  <PageLink
                    href={buildHref(basePath, currentParams, { page: String(result.page + 1) })}
                    disabled={result.page >= result.totalPages}
                  >
                    <ChevronRight className="size-4" />
                  </PageLink>
                </nav>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function FilterGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs font-bold uppercase tracking-wider text-slate-400">{title}</p>
      <div className="mt-2.5 space-y-1">{children}</div>
    </div>
  );
}

function FilterLink({
  href,
  active,
  label,
  count,
}: {
  href: string;
  active: boolean;
  label: string;
  count?: number;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "flex items-center justify-between rounded-lg px-2.5 py-1.5 text-sm transition-all duration-200",
        active
          ? "bg-gradient-to-r from-brand-50 to-teal-50 font-bold text-brand-800"
          : "text-slate-600 hover:bg-slate-50 hover:text-navy-900"
      )}
    >
      <span>{label}</span>
      {count !== undefined && <span className="text-xs text-slate-400">{count}</span>}
    </Link>
  );
}

function PageLink({
  href,
  active,
  disabled,
  children,
}: {
  href: string;
  active?: boolean;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  if (disabled) {
    return (
      <span className="flex size-9 items-center justify-center rounded-xl text-slate-300">
        {children}
      </span>
    );
  }
  return (
    <Link
      href={href}
      className={cn(
        "flex size-9 items-center justify-center rounded-xl text-sm font-semibold transition-all duration-200",
        active
          ? "btn-gradient text-white shadow-soft"
          : "border border-slate-200 bg-white text-slate-600 hover:border-brand-300 hover:text-brand-700"
      )}
    >
      {children}
    </Link>
  );
}
